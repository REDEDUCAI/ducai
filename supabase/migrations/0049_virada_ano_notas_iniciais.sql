-- DUCAI 0049 (pedido do usuário, 17/12/2026)
-- 1) Virada do ano pela secretaria escolar: encerra o ano da escola (todos os diários conferidos), migra as turmas
--    com os alunos para o ano seguinte (série + 1; 9º ano conclui), organiza (renomear, remanejar na mesma série,
--    retidos para a série anterior, novas turmas) e consolida, liberando para pedagogos e professores.
-- 2) Notas e faltas iniciais (aluno que chega de outra escola): lançadas pelo pedagógico, somam no trimestre.

-- ===== 1) Virada do ano por escola =====
alter table public.turmas add column if not exists liberada boolean not null default true;
alter table public.turmas add column if not exists origem_id uuid references public.turmas(id) on delete set null;
alter table public.alunos add column if not exists origem_id uuid references public.alunos(id) on delete set null;

create table if not exists public.escola_anos (
  escola_id uuid not null references public.escolas(id) on delete cascade,
  ano int not null,
  situacao text not null check (situacao in ('preparacao', 'aberto', 'encerrado')),
  encerrado_por uuid references public.perfis(id), encerrado_em timestamptz,
  consolidado_por uuid references public.perfis(id), consolidado_em timestamptz,
  primary key (escola_id, ano)
);
alter table public.escola_anos enable row level security;
create policy escola_anos_ler on public.escola_anos for select to authenticated using (pertence_escola(escola_id) or exists (select 1 from escolas e where e.id = escola_id and eh_semed(e.rede_id)));
grant select on public.escola_anos to authenticated;

-- Quem faz a virada: secretaria escolar da escola, gestão da SEMED da rede ou administrador
create or replace function public.pode_virada(p_escola uuid) returns boolean language sql stable security definer set search_path = public as $$
  select eh_admin() or tem_nivel(p_escola, array['secretaria'])
      or exists (select 1 from escolas e where e.id = p_escola and eh_semed(e.rede_id, array['gestao']))
$$;
grant execute on function public.pode_virada(uuid) to authenticated;

-- Ano encerrado: na rede ou na escola
create or replace function public.ano_encerrado_turma(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from turmas t join escolas e on e.id = t.escola_id join anos_letivos a on a.rede_id = e.rede_id and a.ano = t.ano_letivo
                 where t.id = p_turma and a.situacao = 'encerrado')
      or exists (select 1 from turmas t join escola_anos x on x.escola_id = t.escola_id and x.ano = t.ano_letivo
                 where t.id = p_turma and x.situacao = 'encerrado')
$$;
-- Ano em uso na escola: o menor ano aberto da rede que a escola ainda não encerrou
create or replace function public.ano_ativo_escola(p_escola uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce(
    (select min(a.ano) from anos_letivos a join escolas s on s.rede_id = a.rede_id
      where s.id = p_escola and a.situacao = 'aberto'
        and not exists (select 1 from escola_anos x where x.escola_id = p_escola and x.ano = a.ano and x.situacao = 'encerrado')),
    ano_ativo((select rede_id from escolas where id = p_escola)))
$$;
grant execute on function public.ano_ativo_escola(uuid) to authenticated;

-- Turma em preparação (não liberada) só aparece para a secretaria, a SEMED e o administrador
drop policy if exists turmas_ler on public.turmas;
create policy turmas_ler on public.turmas for select to authenticated using (
  (dono_id is null and (
     (liberada and (escola_id = minha_escola() or eh_admin() or eh_pedagogo_da(escola_id) or tem_nivel(escola_id, array['secretaria']) or tem_vinculo_turma(id)))
     or (not liberada and pode_virada(escola_id))))
  or dono_id = auth.uid());
drop policy if exists turmas_gerir on public.turmas;
create policy turmas_gerir on public.turmas for all to authenticated
  using (dono_id is null and (eh_admin() or (liberada and eh_pedagogo_da(escola_id))))
  with check (dono_id is null and (eh_admin() or eh_pedagogo_da(escola_id)));

-- Pendências da escola: diários com lançamentos e sem o "Conferido"
create or replace function public.pendencias_escola(p_escola uuid, p_ano int) returns table (turma text, componente text, trimestre int) language sql stable security definer set search_path = public as $$
  with usados as (
    select turma_id, componente_id, trimestre from notas_avaliacoes where ano_letivo = p_ano
    union select turma_id, componente_id, tri_da_data(turma_id, data) from diario_aulas where extract(year from data) = p_ano)
  select t.nome, c.nome, u.trimestre from usados u join turmas t on t.id = u.turma_id join componentes c on c.id = u.componente_id
   where t.escola_id = p_escola and t.dono_id is null and t.ano_letivo = p_ano and u.trimestre is not null
     and not exists (select 1 from diario_fechamentos f where f.turma_id = u.turma_id and f.componente_id = u.componente_id and f.ano_letivo = p_ano and f.trimestre = u.trimestre and f.estado = 'conferido')
     and pode_virada(p_escola)
   order by 1, 2, 3
$$;
create or replace function public.encerrar_ano_escola(p_escola uuid, p_ano int, p_forcar boolean default false) returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not pode_virada(p_escola) then raise exception 'Só a secretaria escolar, a gestão da SEMED ou o administrador encerra o ano da escola.'; end if;
  select count(*) into n from pendencias_escola(p_escola, p_ano);
  if n > 0 and not (p_forcar and eh_admin()) then raise exception 'Há % diário(s) sem o "Conferido" do pedagogo. O ano só fecha com todos os diários conferidos.', n; end if;
  insert into escola_anos (escola_id, ano, situacao, encerrado_por, encerrado_em) values (p_escola, p_ano, 'encerrado', auth.uid(), now())
  on conflict (escola_id, ano) do update set situacao = 'encerrado', encerrado_por = auth.uid(), encerrado_em = now();
end $$;

-- Migra as turmas do ano anterior para p_ano (série + 1, mesmo turno), com os alunos ativos. O 9º ano conclui o Fundamental.
create or replace function public.migrar_turmas(p_escola uuid, p_ano int) returns int language plpgsql security definer set search_path = public as $$
declare t record; nova uuid; s int; n int := 0; rd uuid;
begin
  if not pode_virada(p_escola) then raise exception 'Só a secretaria escolar, a gestão da SEMED ou o administrador faz a virada do ano.'; end if;
  select rede_id into rd from escolas where id = p_escola;
  if not exists (select 1 from escola_anos where escola_id = p_escola and ano = p_ano - 1 and situacao = 'encerrado') then
    raise exception 'Encerre antes o ano letivo % da escola.', p_ano - 1; end if;
  if not exists (select 1 from anos_letivos where rede_id = rd and ano = p_ano and situacao = 'aberto') then
    raise exception 'A SEMED ainda não abriu o ano letivo % da rede (com os trimestres cadastrados).', p_ano; end if;
  if exists (select 1 from escola_anos where escola_id = p_escola and ano = p_ano and situacao = 'aberto') then
    raise exception 'As turmas de % já foram consolidadas e liberadas.', p_ano; end if;
  insert into escola_anos (escola_id, ano, situacao) values (p_escola, p_ano, 'preparacao') on conflict (escola_id, ano) do nothing;
  for t in select * from turmas where escola_id = p_escola and ano_letivo = p_ano - 1 and dono_id is null order by nome loop
    s := substring(coalesce(t.serie, t.nome) from '^\s*(\d+)')::int;
    continue when s is null or s >= 9;
    continue when exists (select 1 from turmas where origem_id = t.id);
    insert into turmas (escola_id, ano_letivo, nome, serie, turno, liberada, origem_id)
    values (p_escola, p_ano, regexp_replace(t.nome, '^\s*\d+', (s + 1)::text), regexp_replace(coalesce(t.serie, s || 'º ano'), '^\s*\d+', (s + 1)::text), t.turno, false, t.id)
    returning id into nova;
    insert into alunos (turma_id, numero, nome, ativo, origem_id)
    select nova, a.numero, a.nome, true, a.id from alunos a where a.turma_id = t.id and a.ativo order by a.numero nulls last, a.nome;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Organização antes de liberar: renomear, criar turma, remanejar aluno (mesma série; retido vai para a série que cursou)
create or replace function public.turma_em_preparacao(p_turma uuid) returns uuid language plpgsql stable security definer set search_path = public as $$
declare e uuid;
begin
  select escola_id into e from turmas where id = p_turma and dono_id is null and not liberada;
  if e is null then raise exception 'A turma já foi liberada para a equipe; a organização da virada está encerrada.'; end if;
  if not pode_virada(e) then raise exception 'Só a secretaria escolar organiza as turmas na virada do ano.'; end if;
  return e;
end $$;
create or replace function public.renomear_turma(p_turma uuid, p_nome text) returns void language plpgsql security definer set search_path = public as $$
begin
  perform turma_em_preparacao(p_turma);
  if length(trim(coalesce(p_nome, ''))) < 2 then raise exception 'Informe o nome da turma.'; end if;
  update turmas set nome = trim(p_nome) where id = p_turma;
end $$;
create or replace function public.criar_turma_virada(p_escola uuid, p_ano int, p_nome text, p_serie text, p_turno text) returns uuid language plpgsql security definer set search_path = public as $$
declare id uuid;
begin
  if not pode_virada(p_escola) then raise exception 'Sem permissão.'; end if;
  if not exists (select 1 from escola_anos where escola_id = p_escola and ano = p_ano and situacao = 'preparacao') then raise exception 'O ano % não está em preparação nesta escola.', p_ano; end if;
  insert into turmas (escola_id, ano_letivo, nome, serie, turno, liberada) values (p_escola, p_ano, trim(p_nome), trim(p_serie), p_turno, false) returning turmas.id into id;
  return id;
end $$;
create or replace function public.remanejar_aluno(p_aluno uuid, p_destino uuid) returns void language plpgsql security definer set search_path = public as $$
declare a record; o record; d record; serie_cursada text;
begin
  select * into a from alunos where id = p_aluno;
  select * into o from turmas where id = a.turma_id;
  select * into d from turmas where id = p_destino;
  perform turma_em_preparacao(o.id); perform turma_em_preparacao(d.id);
  if d.escola_id <> o.escola_id or d.ano_letivo <> o.ano_letivo then raise exception 'A turma de destino precisa ser da mesma escola e do mesmo ano.'; end if;
  select t.serie into serie_cursada from alunos x join turmas t on t.id = x.turma_id where x.id = a.origem_id;
  if coalesce(d.serie, '') <> coalesce(o.serie, '') and coalesce(d.serie, '') <> coalesce(serie_cursada, '#') then
    raise exception 'Remaneje para uma turma da mesma série (%). Aluno retido vai para a série que cursou (%).', o.serie, coalesce(serie_cursada, '—'); end if;
  update alunos set turma_id = p_destino, numero = (select coalesce(max(numero), 0) + 1 from alunos where turma_id = p_destino) where id = p_aluno;
end $$;
-- Consolida: libera as turmas do ano para pedagogos e professores
create or replace function public.consolidar_turmas(p_escola uuid, p_ano int) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not pode_virada(p_escola) then raise exception 'Sem permissão.'; end if;
  if not exists (select 1 from escola_anos where escola_id = p_escola and ano = p_ano and situacao = 'preparacao') then raise exception 'O ano % não está em preparação nesta escola.', p_ano; end if;
  update turmas set liberada = true where escola_id = p_escola and ano_letivo = p_ano and dono_id is null and not liberada;
  get diagnostics n = row_count;
  update escola_anos set situacao = 'aberto', consolidado_por = auth.uid(), consolidado_em = now() where escola_id = p_escola and ano = p_ano;
  return n;
end $$;
grant execute on function public.pendencias_escola(uuid, int), public.encerrar_ano_escola(uuid, int, boolean), public.migrar_turmas(uuid, int),
  public.renomear_turma(uuid, text), public.criar_turma_virada(uuid, int, text, text, text), public.remanejar_aluno(uuid, uuid), public.consolidar_turmas(uuid, int) to authenticated;

-- A SEMED abre o ano da rede (trimestres cadastrados); cada escola faz a própria virada. Não copia mais turmas aqui.
create or replace function public.abrir_ano_letivo(p_rede uuid, p_ano int, p_copiar boolean default false) returns int language plpgsql security definer set search_path = public as $$
begin
  if not (eh_admin() or eh_semed(p_rede, array['gestao'])) then raise exception 'Só o administrador ou a gestão da SEMED abre o ano letivo da rede.'; end if;
  if not exists (select 1 from trimestres where rede_id = p_rede and ano_letivo = p_ano) then raise exception 'Cadastre antes os trimestres de % no calendário da rede (Administração › Rede).', p_ano; end if;
  insert into anos_letivos (rede_id, ano) values (p_rede, p_ano) on conflict (rede_id, ano) do update set situacao = 'aberto';
  return 0;
end $$;

-- ===== 2) Notas e faltas iniciais (aluno vindo de outra escola) =====
create table if not exists public.notas_iniciais (
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  ano_letivo int not null,
  trimestre int not null check (trimestre between 1 and 3),
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  nota numeric(5,2) check (nota >= 0),
  faltas int not null default 0 check (faltas >= 0),
  registrado_por uuid references public.perfis(id) default auth.uid(),
  atualizado_em timestamptz not null default now(),
  primary key (aluno_id, componente_id, ano_letivo, trimestre)
);
alter table public.notas_iniciais enable row level security;
create policy ni_ler on public.notas_iniciais for select to authenticated using (le_diario(turma_id));
create policy ni_gerir on public.notas_iniciais for all to authenticated using (gere_turma(turma_id)) with check (gere_turma(turma_id));
grant select, insert, update, delete on public.notas_iniciais to authenticated;

create or replace function public.nota_inicial(p_aluno uuid, p_comp uuid, p_ano int, p_tri int) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((select nota from notas_iniciais where aluno_id = p_aluno and componente_id = p_comp and ano_letivo = p_ano and trimestre = p_tri), 0)
$$;
create or replace function public.soma_lancada(p_aluno uuid, p_turma uuid, p_comp uuid, p_ano int, p_tri int) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(l.nota), 0) from notas_lancamentos l join notas_avaliacoes a on a.id = l.avaliacao_id
   where a.turma_id = p_turma and a.componente_id = p_comp and a.ano_letivo = p_ano and a.trimestre = p_tri and l.aluno_id = p_aluno
$$;
-- Nota inicial + notas do trimestre não passam do valor do trimestre (30/30/40)
create or replace function public.notas_ini_regras() returns trigger language plpgsql security definer set search_path = public as $$
declare lim numeric := pontos_trimestre(new.trimestre); s numeric;
begin
  s := soma_lancada(new.aluno_id, new.turma_id, new.componente_id, new.ano_letivo, new.trimestre);
  if coalesce(new.nota, 0) + s > lim then raise exception 'Nota inicial (%) + notas já lançadas (%) passam do valor do trimestre (%).', new.nota, s, lim; end if;
  new.atualizado_em := now();
  return new;
end $$;
drop trigger if exists notas_ini_regras on public.notas_iniciais;
create trigger notas_ini_regras before insert or update on public.notas_iniciais for each row execute function public.notas_ini_regras();
drop trigger if exists notas_trava on public.notas_iniciais;
create trigger notas_trava before insert or update or delete on public.notas_iniciais for each row execute function public.notas_trava();
drop trigger if exists trava_ano on public.notas_iniciais;
create trigger trava_ano before insert or update or delete on public.notas_iniciais for each row execute function public.trava_ano('turma_id');

create or replace function public.notas_lanc_regras() returns trigger language plpgsql security definer set search_path = public as $$
declare av record; s numeric; ini numeric;
begin
  select * into av from notas_avaliacoes where id = new.avaliacao_id;
  if new.nota > av.valor then raise exception 'A nota (%) passa do valor da avaliação (%).', new.nota, av.valor; end if;
  ini := nota_inicial(new.aluno_id, av.componente_id, av.ano_letivo, av.trimestre);
  if ini > 0 then
    s := soma_lancada(new.aluno_id, av.turma_id, av.componente_id, av.ano_letivo, av.trimestre)
         - coalesce((select nota from notas_lancamentos where avaliacao_id = new.avaliacao_id and aluno_id = new.aluno_id), 0) + new.nota;
    if s + ini > pontos_trimestre(av.trimestre) then raise exception 'Com a nota inicial (%), o aluno passaria do valor do trimestre (%).', ini, pontos_trimestre(av.trimestre); end if;
  end if;
  new.atualizado_em := now();
  return new;
end $$;
-- Recuperação trimestral considera a nota inicial na soma
create or replace function public.notas_rec_regras() returns trigger language plpgsql security definer set search_path = public as $$
declare soma numeric; lim numeric := pontos_trimestre(new.trimestre) * 0.6;
begin
  if new.nota > lim then raise exception 'A recuperação trimestral vale no máximo % pontos (60%% do trimestre, Regimento art. 142).', lim; end if;
  soma := soma_lancada(new.aluno_id, new.turma_id, new.componente_id, new.ano_letivo, new.trimestre) + nota_inicial(new.aluno_id, new.componente_id, new.ano_letivo, new.trimestre);
  if soma >= lim then raise exception 'O aluno já alcançou o mínimo do trimestre (% pontos); não há recuperação.', lim; end if;
  new.atualizado_em := now();
  return new;
end $$;
select 'ok';
