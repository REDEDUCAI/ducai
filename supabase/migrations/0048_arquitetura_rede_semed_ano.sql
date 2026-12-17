-- DUCAI 0048: arquitetura multi-rede (decisão do usuário, 17/12/2026)
-- 1) auditoria de isolamento; 2) SEMED com setores e secretaria escolar; 3) habilitação por escola (lotação);
-- 4) ano letivo ativo, encerramento (arquivo só consulta) e abertura; 5) ativar rede e escola em um clique.

-- ===== 2) SEMED: estrutura gerencial da rede, acima das escolas =====
create table if not exists public.semed_membros (
  rede_id uuid not null references public.redes(id) on delete cascade,
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  setor text not null check (length(trim(setor)) > 1),
  nivel text not null check (nivel in ('gestao', 'pedagogico')),
  criado_por uuid references public.perfis(id) default auth.uid(),
  criado_em timestamptz not null default now(),
  primary key (rede_id, perfil_id)
);
create or replace function public.eh_semed(p_rede uuid, p_niveis text[] default array['gestao', 'pedagogico']) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from semed_membros where rede_id = p_rede and perfil_id = auth.uid() and nivel = any(p_niveis))
$$;
-- Nível na escola: lotação (habilitação na escola) ou SEMED da rede da escola. SEMED gestão vale como gestão e pedagógico.
create or replace function public.tem_nivel(p_escola uuid, p_niveis text[]) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from lotacoes l join escola_cargos c on c.escola_id = l.escola_id and c.codigo = l.cargo
                 where l.perfil_id = auth.uid() and l.escola_id = p_escola and c.ativo and c.nivel = any(p_niveis))
      or exists (select 1 from semed_membros m join escolas e on e.rede_id = m.rede_id
                 where e.id = p_escola and m.perfil_id = auth.uid()
                   and (m.nivel = any(p_niveis) or (m.nivel = 'gestao' and 'pedagogico' = any(p_niveis))))
$$;
-- Pertence à escola: lotado, com vínculo em turma, escola principal, gestor, SEMED ou admin
create or replace function public.pertence_escola(p_escola uuid) returns boolean language sql stable security definer set search_path = public as $$
  select eh_admin() or minha_escola() = p_escola or eh_pedagogo_da(p_escola)
      or exists (select 1 from lotacoes where perfil_id = auth.uid() and escola_id = p_escola)
      or exists (select 1 from vinculos v join turmas t on t.id = v.turma_id where v.professor_id = auth.uid() and t.escola_id = p_escola)
$$;
grant execute on function public.eh_semed(uuid, text[]), public.pertence_escola(uuid), public.tem_nivel(uuid, text[]) to authenticated;

alter table public.semed_membros enable row level security;
create policy semed_ler on public.semed_membros for select to authenticated using (perfil_id = auth.uid() or eh_admin() or eh_semed(rede_id));
create policy semed_gerir on public.semed_membros for all to authenticated using (eh_admin() or eh_semed(rede_id, array['gestao'])) with check (eh_admin() or eh_semed(rede_id, array['gestao']));
grant select, insert, update, delete on public.semed_membros to authenticated;

-- Adicionar membro da SEMED pelo e-mail (a pessoa precisa ter conta)
create or replace function public.semed_adicionar(p_rede uuid, p_email text, p_setor text, p_nivel text) returns void language plpgsql security definer set search_path = public as $$
declare p uuid;
begin
  if not (eh_admin() or eh_semed(p_rede, array['gestao'])) then raise exception 'Só o administrador ou a gestão da SEMED cadastra a equipe da Secretaria.'; end if;
  select id into p from perfis where lower(email) = lower(trim(p_email));
  if p is null then raise exception 'Não há conta com o e-mail %. A pessoa precisa criar o cadastro na DUCAI primeiro.', p_email; end if;
  insert into semed_membros (rede_id, perfil_id, setor, nivel) values (p_rede, p, trim(p_setor), p_nivel)
  on conflict (rede_id, perfil_id) do update set setor = excluded.setor, nivel = excluded.nivel;
  update perfis set papel = 'pedagogo' where id = p and papel = 'pendente';
end $$;
grant execute on function public.semed_adicionar(uuid, text, text, text) to authenticated;

-- Secretaria escolar (lotação com nível "secretaria"): lê o diário, cuida dos alunos e desbloqueia o diário para ajustes
create or replace function public.le_diario(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select gere_turma(p_turma) or exists (select 1 from vinculos v where v.turma_id = p_turma and v.professor_id = auth.uid())
    or exists (select 1 from turmas where id = p_turma and dono_id = auth.uid())
    or exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null and tem_nivel(t.escola_id, array['secretaria']))
$$;
create or replace function public.desbloquear_diario(p_turma uuid, p_comp uuid, p_ano int, p_tri int, p_motivo text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not (gere_turma(p_turma) or exists (select 1 from turmas t where t.id = p_turma and tem_nivel(t.escola_id, array['secretaria']))) then
    raise exception 'Só o pedagogo, a secretaria escolar ou a administração desbloqueia o diário.'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 5 then raise exception 'Informe o motivo do desbloqueio.'; end if;
  insert into diario_fechamentos (turma_id, componente_id, ano_letivo, trimestre, estado, desbloqueado_por, desbloqueado_em, motivo)
  values (p_turma, p_comp, p_ano, p_tri, 'desbloqueado', auth.uid(), now(), p_motivo)
  on conflict (turma_id, componente_id, ano_letivo, trimestre) do update set estado = 'desbloqueado', desbloqueado_por = auth.uid(), desbloqueado_em = now(), motivo = p_motivo;
end $$;
drop policy if exists alunos_secretaria on public.alunos;
create policy alunos_secretaria on public.alunos for all to authenticated
  using (exists (select 1 from turmas t where t.id = turma_id and t.dono_id is null and tem_nivel(t.escola_id, array['secretaria'])))
  with check (exists (select 1 from turmas t where t.id = turma_id and t.dono_id is null and tem_nivel(t.escola_id, array['secretaria'])));

-- Acessos do usuário (para a tela): SEMED e níveis por escola
create or replace function public.meus_acessos() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'semed', coalesce((select jsonb_agg(jsonb_build_object('rede_id', m.rede_id, 'rede', r.nome, 'setor', m.setor, 'nivel', m.nivel)) from semed_membros m join redes r on r.id = m.rede_id where m.perfil_id = auth.uid()), '[]'),
    'escolas', coalesce((select jsonb_agg(distinct jsonb_build_object('escola_id', l.escola_id, 'nivel', c.nivel)) from lotacoes l join escola_cargos c on c.escola_id = l.escola_id and c.codigo = l.cargo where l.perfil_id = auth.uid() and c.ativo), '[]'))
$$;
grant execute on function public.meus_acessos() to authenticated;

-- ===== 1) Auditoria de isolamento =====
drop policy if exists catalogo_carga on public.catalogo_escolas;  -- carga anônima liberada só para a importação inicial
drop policy if exists at_ler on public.aberturas_trimestre;
create policy at_ler on public.aberturas_trimestre for select to authenticated using (pertence_escola(escola_id));
drop policy if exists th_ler on public.trimestre_historico;
create policy th_ler on public.trimestre_historico for select to authenticated using (exists (select 1 from aberturas_trimestre a where a.id = abertura_id and pertence_escola(a.escola_id)));
drop policy if exists escola_cargos_ler on public.escola_cargos;
create policy escola_cargos_ler on public.escola_cargos for select to authenticated using (pertence_escola(escola_id));
drop policy if exists perfis_ler on public.perfis;
create policy perfis_ler on public.perfis for select to authenticated using (
  id = auth.uid() or eh_admin()
  or (escola_id is not null and eh_pedagogo_da(escola_id))
  or exists (select 1 from lotacoes l where l.perfil_id = perfis.id and eh_pedagogo_da(l.escola_id))
  or exists (select 1 from semed_membros m where m.perfil_id = perfis.id and eh_semed(m.rede_id))
);
create or replace function public.tem_vinculo_turma(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from vinculos where turma_id = p_turma and professor_id = auth.uid())
$$;
grant execute on function public.tem_vinculo_turma(uuid) to authenticated;
drop policy if exists turmas_ler on public.turmas;
create policy turmas_ler on public.turmas for select to authenticated using (
  (dono_id is null and (escola_id = minha_escola() or eh_admin() or eh_pedagogo_da(escola_id) or tem_nivel(escola_id, array['secretaria'])
     or tem_vinculo_turma(id)))
  or dono_id = auth.uid());
-- Calendário, trimestres e dados da rede: SEMED gestão administra a própria rede
drop policy if exists trimestres_semed on public.trimestres;
create policy trimestres_semed on public.trimestres for all to authenticated using (eh_semed(rede_id, array['gestao'])) with check (eh_semed(rede_id, array['gestao']));
drop policy if exists calendarios_semed on public.calendarios;
create policy calendarios_semed on public.calendarios for all to authenticated using (eh_semed(rede_id, array['gestao'])) with check (eh_semed(rede_id, array['gestao']));
drop policy if exists cal_eventos_semed on public.calendario_eventos;
create policy cal_eventos_semed on public.calendario_eventos for all to authenticated using (eh_semed(rede_id, array['gestao'])) with check (eh_semed(rede_id, array['gestao']));
drop policy if exists cal_eventos_ler_semed on public.calendario_eventos;
create policy cal_eventos_ler_semed on public.calendario_eventos for select to authenticated using (eh_semed(rede_id));
drop policy if exists redes_semed on public.redes;
create policy redes_semed on public.redes for update to authenticated using (eh_semed(id, array['gestao'])) with check (eh_semed(id, array['gestao']));

-- ===== 4) Ano letivo =====
create table if not exists public.anos_letivos (
  rede_id uuid not null references public.redes(id) on delete cascade,
  ano int not null,
  situacao text not null default 'aberto' check (situacao in ('aberto', 'encerrado')),
  aberto_em timestamptz not null default now(), aberto_por uuid references public.perfis(id) default auth.uid(),
  encerrado_em timestamptz, encerrado_por uuid references public.perfis(id), motivo_reabertura text,
  primary key (rede_id, ano)
);
insert into public.anos_letivos (rede_id, ano) select rede_id, min(ano_letivo) from public.trimestres where rede_id is not null group by rede_id on conflict do nothing;
alter table public.anos_letivos enable row level security;
create policy anos_ler on public.anos_letivos for select to authenticated using (true);
grant select on public.anos_letivos to authenticated;

-- Ano ativo da rede: o maior ano aberto
create or replace function public.ano_ativo(p_rede uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce((select max(ano) from anos_letivos where rede_id = p_rede and situacao = 'aberto'), (select max(ano) from anos_letivos where rede_id = p_rede), extract(year from hoje_br())::int)
$$;
create or replace function public.ano_encerrado_turma(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from turmas t join escolas e on e.id = t.escola_id join anos_letivos a on a.rede_id = e.rede_id and a.ano = t.ano_letivo
                 where t.id = p_turma and a.situacao = 'encerrado')
$$;
grant execute on function public.ano_ativo(uuid), public.ano_encerrado_turma(uuid) to authenticated;

-- Trava do arquivo: ano encerrado é só consulta. Argumentos: coluna com o id e, se for o caso, tabela-mãe que tem turma_id.
create or replace function public.trava_ano() returns trigger language plpgsql security definer set search_path = public as $$
declare v jsonb; t uuid;
begin
  if tg_op = 'DELETE' then v := to_jsonb(old); else v := to_jsonb(new); end if;
  if v->>tg_argv[0] is null then return coalesce(new, old); end if;
  if tg_nargs > 1 then execute format('select turma_id from %I where id = $1', tg_argv[1]) into t using (v->>tg_argv[0])::uuid;
  else t := (v->>tg_argv[0])::uuid; end if;
  if t is not null and ano_encerrado_turma(t) then raise exception 'Este ano letivo está encerrado: o arquivo é só para consulta.'; end if;
  return coalesce(new, old);
end $$;
do $$
declare x text[];
begin
  foreach x slice 1 in array array[
    ['turmas', 'id', ''], ['alunos', 'turma_id', ''], ['vinculos', 'turma_id', ''], ['planos_trimestrais', 'turma_id', ''], ['planos_semanais', 'turma_id', ''],
    ['diario_aulas', 'turma_id', ''], ['diario_faltas', 'aula_id', 'diario_aulas'], ['atestados', 'turma_id', ''], ['notas_avaliacoes', 'turma_id', ''],
    ['notas_lancamentos', 'avaliacao_id', 'notas_avaliacoes'], ['notas_recuperacao', 'turma_id', ''], ['notas_recuperacao_final', 'turma_id', ''],
    ['registros_conduta', 'turma_id', ''], ['provas', 'turma_id', ''], ['diario_fechamentos', 'turma_id', '']]
  loop
    execute format('drop trigger if exists trava_ano on public.%I', x[1]);
    if x[3] = '' then execute format('create trigger trava_ano before insert or update or delete on public.%I for each row execute function public.trava_ano(%L)', x[1], x[2]);
    else execute format('create trigger trava_ano before insert or update or delete on public.%I for each row execute function public.trava_ano(%L, %L)', x[1], x[2], x[3]); end if;
  end loop;
end $$;

-- Pendências do encerramento: diários (turma x disciplina x trimestre) com lançamentos e sem o "Conferido"
create or replace function public.pendencias_ano(p_rede uuid, p_ano int) returns table (escola text, turma text, componente text, trimestre int) language sql stable security definer set search_path = public as $$
  with usados as (
    select turma_id, componente_id, trimestre from notas_avaliacoes where ano_letivo = p_ano
    union select turma_id, componente_id, tri_da_data(turma_id, data) from diario_aulas where extract(year from data) = p_ano)
  select e.nome, t.nome, c.nome, u.trimestre from usados u join turmas t on t.id = u.turma_id join escolas e on e.id = t.escola_id join componentes c on c.id = u.componente_id
   where e.rede_id = p_rede and t.dono_id is null and u.trimestre is not null
     and not exists (select 1 from diario_fechamentos f where f.turma_id = u.turma_id and f.componente_id = u.componente_id and f.ano_letivo = p_ano and f.trimestre = u.trimestre and f.estado = 'conferido')
     and (eh_admin() or eh_semed(p_rede))
   order by 1, 2, 3, 4
$$;
create or replace function public.encerrar_ano_letivo(p_rede uuid, p_ano int, p_forcar boolean default false) returns void language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not (eh_admin() or eh_semed(p_rede, array['gestao'])) then raise exception 'Só o administrador ou a gestão da SEMED encerra o ano letivo.'; end if;
  select count(*) into n from pendencias_ano(p_rede, p_ano);
  if n > 0 and not (p_forcar and eh_admin()) then raise exception 'Há % diário(s) sem o "Conferido" do pedagogo. Confira antes de encerrar.', n; end if;
  update anos_letivos set situacao = 'encerrado', encerrado_em = now(), encerrado_por = auth.uid() where rede_id = p_rede and ano = p_ano;
  if not found then raise exception 'Ano letivo % não cadastrado nesta rede.', p_ano; end if;
end $$;
-- Abre o ano seguinte; com p_copiar, cria as turmas das escolas institucionais com os mesmos nomes, séries e turnos
create or replace function public.abrir_ano_letivo(p_rede uuid, p_ano int, p_copiar boolean default true) returns int language plpgsql security definer set search_path = public as $$
declare n int := 0;
begin
  if not (eh_admin() or eh_semed(p_rede, array['gestao'])) then raise exception 'Só o administrador ou a gestão da SEMED abre o ano letivo.'; end if;
  if exists (select 1 from anos_letivos where rede_id = p_rede and ano < p_ano and situacao = 'aberto') then raise exception 'Encerre o ano letivo anterior antes de abrir %.', p_ano; end if;
  if not exists (select 1 from trimestres where rede_id = p_rede and ano_letivo = p_ano) then raise exception 'Cadastre antes os trimestres de % no calendário da rede (Administração › Rede).', p_ano; end if;
  insert into anos_letivos (rede_id, ano) values (p_rede, p_ano) on conflict (rede_id, ano) do update set situacao = 'aberto';
  if p_copiar then
    insert into turmas (escola_id, ano_letivo, nome, serie, turno, pedagogo_id, orientador_id)
    select t.escola_id, p_ano, t.nome, t.serie, t.turno, t.pedagogo_id, t.orientador_id
      from turmas t join escolas e on e.id = t.escola_id
     where e.rede_id = p_rede and e.modo = 'institucional' and t.dono_id is null and t.ano_letivo = p_ano - 1
    on conflict (escola_id, ano_letivo, nome) where dono_id is null do nothing;
    get diagnostics n = row_count;
  end if;
  return n;
end $$;
create or replace function public.reabrir_ano_letivo(p_rede uuid, p_ano int, p_motivo text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só o administrador da plataforma reabre um ano encerrado.'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 5 then raise exception 'Informe o motivo da reabertura.'; end if;
  update anos_letivos set situacao = 'aberto', motivo_reabertura = p_motivo where rede_id = p_rede and ano = p_ano;
end $$;
grant execute on function public.pendencias_ano(uuid, int), public.encerrar_ano_letivo(uuid, int, boolean), public.abrir_ano_letivo(uuid, int, boolean), public.reabrir_ano_letivo(uuid, int, text) to authenticated;

-- ===== 5) Ativar rede e escola em um clique (puxam a estrutura do esqueleto central) =====
create or replace function public.ativar_rede(p_nome text, p_municipio text, p_uf text, p_tipo text, p_ano int, p_trimestres jsonb, p_dias_encerramento int default 7) returns uuid language plpgsql security definer set search_path = public as $$
declare r uuid; x jsonb; i int := 0;
begin
  if not eh_admin() then raise exception 'Só o administrador da plataforma ativa uma rede.'; end if;
  if jsonb_array_length(p_trimestres) <> 3 then raise exception 'Informe início e fim dos 3 trimestres.'; end if;
  insert into redes (nome, municipio, uf, tipo, dias_encerramento) values (trim(p_nome), trim(p_municipio), upper(p_uf), p_tipo, p_dias_encerramento) returning id into r;
  for x in select * from jsonb_array_elements(p_trimestres) loop
    i := i + 1;
    insert into trimestres (rede_id, ano_letivo, numero, inicio, fim) values (r, p_ano, i, (x->>'inicio')::date, (x->>'fim')::date);
  end loop;
  insert into anos_letivos (rede_id, ano) values (r, p_ano);
  insert into calendarios (rede_id, ano_letivo) values (r, p_ano) on conflict do nothing;
  return r;
end $$;
-- Ativa a escola na rede (modo institucional) a partir do cadastro ou do catálogo do Censo (INEP) e puxa a estrutura da escola
create or replace function public.ativar_escola(p_rede uuid, p_inep text) returns uuid language plpgsql security definer set search_path = public as $$
declare e uuid; c record;
begin
  if not (eh_admin() or eh_semed(p_rede, array['gestao'])) then raise exception 'Só o administrador ou a gestão da SEMED ativa escolas.'; end if;
  select id into e from escolas where inep = trim(p_inep);
  if e is null then
    select * into c from catalogo_escolas where inep = trim(p_inep);
    if not found then raise exception 'INEP % não encontrado no catálogo do Censo Escolar.', p_inep; end if;
    insert into escolas (rede_id, nome, inep, municipio, modo) values (p_rede, c.nome, c.inep, c.municipio, 'institucional') returning id into e;
  else
    update escolas set rede_id = p_rede, modo = 'institucional' where id = e;
  end if;
  perform puxar_estrutura(e);
  return e;
end $$;
create or replace function public.desativar_escola(p_escola uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not (eh_admin() or exists (select 1 from escolas where id = p_escola and eh_semed(rede_id, array['gestao']))) then raise exception 'Sem permissão.'; end if;
  update escolas set modo = 'avulsa' where id = p_escola;
end $$;
grant execute on function public.ativar_rede(text, text, text, text, int, jsonb, int), public.ativar_escola(uuid, text), public.desativar_escola(uuid) to authenticated;
select 'ok';
