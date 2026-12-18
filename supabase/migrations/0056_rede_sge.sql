-- DUCAI 0056: recursos de rede inspirados no SGE de Guarapari (pedido do usuário, 18/12/2026, "todos").
-- 1) importação de alunos colados da planilha do SGE; 3) conselho de classe; 4) educação especial (laudo, AEE, PEI);
-- 5) acompanhamento da turma e do aluno; 6) painel da rede; 7) SEMED bloqueia/libera trimestre; 8) pontos por trimestre da rede;
-- 9) inconsistências no sino. (O item 2, habilidades não trabalhadas, é calculado na tela a partir dos planos.)

-- Quem cuida da escola: admin, pedagogo/gestão, secretaria escolar ou SEMED da rede
create or replace function public.cuida_escola(p_escola uuid) returns boolean language sql stable security definer set search_path = public as $$
  select eh_admin() or eh_pedagogo_da(p_escola) or tem_nivel(p_escola, array['gestao', 'pedagogico', 'secretaria'])
$$;
grant execute on function public.cuida_escola(uuid) to authenticated;

-- ===== 1) Importação (SGE) =====
alter table public.alunos add column if not exists nascimento date;
alter table public.alunos add column if not exists matricula_sge text;

-- p_linhas: [{turma, nome, matricula, nascimento}] (nascimento em AAAA-MM-DD). Não duplica aluno já existente na turma (mesmo nome).
create or replace function public.importar_alunos(p_escola uuid, p_ano int, p_linhas jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare l jsonb; t uuid; n int := 0; ja int := 0; sem text[] := '{}'; nm text; tn text;
begin
  if not cuida_escola(p_escola) then raise exception 'Só a equipe gestora ou a secretaria da escola importa alunos.'; end if;
  for l in select * from jsonb_array_elements(p_linhas) loop
    nm := upper(trim(regexp_replace(l->>'nome', '\s+', ' ', 'g'))); tn := trim(l->>'turma');
    if coalesce(nm, '') = '' or coalesce(tn, '') = '' then continue; end if;
    select id into t from turmas where escola_id = p_escola and ano_letivo = p_ano
      and upper(regexp_replace(nome, '[\s°ºª]', '', 'g')) = upper(regexp_replace(tn, '[\s°ºª]', '', 'g')) limit 1;
    if t is null then if not tn = any(sem) then sem := sem || tn; end if; continue; end if;
    if exists (select 1 from alunos where turma_id = t and upper(nome) = nm) then
      update alunos set matricula_sge = coalesce(nullif(l->>'matricula', ''), matricula_sge), nascimento = coalesce(nullif(l->>'nascimento', '')::date, nascimento)
       where turma_id = t and upper(nome) = nm;
      ja := ja + 1; continue;
    end if;
    insert into alunos (turma_id, nome, matricula_sge, nascimento) values (t, nm, nullif(l->>'matricula', ''), nullif(l->>'nascimento', '')::date);
    n := n + 1;
  end loop;
  perform renumerar_turma(x.id) from turmas x where x.escola_id = p_escola and x.ano_letivo = p_ano;
  return jsonb_build_object('incluidos', n, 'atualizados', ja, 'turmas_nao_encontradas', to_jsonb(sem));
end $$;
grant execute on function public.importar_alunos(uuid, int, jsonb) to authenticated;

-- ===== 3) Conselho de classe =====
create table if not exists public.conselhos_classe (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  ano_letivo int not null,
  etapa int not null check (etapa between 1 and 4), -- 1 a 3 = trimestre, 4 = final
  data date not null,
  turno text,
  participantes text,
  ata text,
  alunos jsonb not null default '[]', -- [{aluno_id, deliberacao, encaminhamento}]
  registrado_por uuid references public.perfis(id) default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (turma_id, ano_letivo, etapa)
);
alter table public.conselhos_classe enable row level security;
create policy conselho_ler on public.conselhos_classe for select to authenticated using (le_diario(turma_id));
create policy conselho_gerir on public.conselhos_classe for all to authenticated using (gere_turma(turma_id)) with check (gere_turma(turma_id));
grant select, insert, update, delete on public.conselhos_classe to authenticated;
create trigger trava_ano before insert or update or delete on public.conselhos_classe for each row execute function public.trava_ano('turma_id');

-- ===== 4) Educação especial =====
-- Laudo: dado de saúde (LGPD art. 11), só equipe gestora da escola.
create table if not exists public.alunos_laudos (
  aluno_id uuid primary key references public.alunos(id) on delete cascade,
  descricao text not null,
  data_laudo date,
  profissional text,
  observacao text,
  atualizado_por uuid references public.perfis(id) default auth.uid(),
  atualizado_em timestamptz not null default now()
);
alter table public.alunos_laudos enable row level security;
create policy laudo_gestor on public.alunos_laudos for all to authenticated
  using (exists (select 1 from alunos a where a.id = aluno_id and gere_turma(a.turma_id)))
  with check (exists (select 1 from alunos a where a.id = aluno_id and gere_turma(a.turma_id)));
grant select, insert, update, delete on public.alunos_laudos to authenticated;

-- Plano de trabalho AEE e PEI: a equipe e os professores da turma leem e escrevem (o PEI é construído em conjunto).
create table if not exists public.alunos_pei (
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  ano_letivo int not null,
  publico_alvo text,          -- deficiência, TEA ou altas habilidades/superdotação (Lei 13.146/2015; PNEEPEI 2008)
  potencialidades text,
  necessidades text,
  objetivos text,
  adaptacoes text,            -- adaptações curriculares e de avaliação
  recursos text,
  plano_aee text,             -- plano de trabalho do AEE (sala de recursos)
  avaliacao text,
  atualizado_por uuid references public.perfis(id) default auth.uid(),
  atualizado_em timestamptz not null default now(),
  primary key (aluno_id, ano_letivo)
);
alter table public.alunos_pei enable row level security;
create policy pei_turma on public.alunos_pei for all to authenticated
  using (exists (select 1 from alunos a where a.id = aluno_id and le_diario(a.turma_id)))
  with check (exists (select 1 from alunos a where a.id = aluno_id and le_diario(a.turma_id)));
grant select, insert, update, delete on public.alunos_pei to authenticated;

-- ===== 5) Acompanhamento da turma e do aluno =====
create table if not exists public.acompanhamentos (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  aluno_id uuid references public.alunos(id) on delete cascade, -- vazio = a turma toda
  data date not null default (now() at time zone 'America/Sao_Paulo')::date,
  objetivo text, material text, atividade text,
  observacao text not null check (length(trim(observacao)) > 2),
  autor_id uuid references public.perfis(id) default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists acompanhamentos_turma on public.acompanhamentos (turma_id, data);
alter table public.acompanhamentos enable row level security;
create policy acomp_ler on public.acompanhamentos for select to authenticated using (le_diario(turma_id));
create policy acomp_inserir on public.acompanhamentos for insert to authenticated with check (le_diario(turma_id) and autor_id = auth.uid());
create policy acomp_alterar on public.acompanhamentos for update to authenticated using (autor_id = auth.uid() or gere_turma(turma_id));
create policy acomp_excluir on public.acompanhamentos for delete to authenticated using (autor_id = auth.uid() or gere_turma(turma_id));
grant select, insert, update, delete on public.acompanhamentos to authenticated;

-- ===== 8) Pontos por trimestre definidos pela rede (padrão do Regimento Comum: 30/30/40) =====
alter table public.redes add column if not exists pontos int[] not null default '{30,30,40}';
do $$ begin
  alter table public.redes add constraint redes_pontos_ok check (array_length(pontos, 1) = 3 and pontos[1] + pontos[2] + pontos[3] = 100 and pontos[1] > 0 and pontos[2] > 0 and pontos[3] > 0);
exception when duplicate_object then null; end $$;
create or replace function public.pontos_trimestre(p_tri int, p_turma uuid) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((select r.pontos[p_tri] from redes r where r.id = rede_da_turma(p_turma)), pontos_trimestre(p_tri))::numeric
$$;
grant execute on function public.pontos_trimestre(int, uuid) to authenticated;
-- Funções do diário passam a usar o valor da rede da turma
do $$ declare f record; d text; begin
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname <> 'pontos_trimestre' and p.prosrc ~ 'pontos_trimestre\(\w+\.trimestre\)' loop
    d := regexp_replace(pg_get_functiondef(f.oid), 'pontos_trimestre\((\w+)\.trimestre\)', 'pontos_trimestre(\1.trimestre, \1.turma_id)', 'g');
    execute d;
  end loop;
end $$;
create or replace function public.redes_pontos_semed() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.pontos is distinct from old.pontos and not (eh_admin() or eh_semed(new.id, array['gestao'])) then
    raise exception 'Só a SEMED (gestão) altera a distribuição de pontos da rede.'; end if;
  return new;
end $$;
drop trigger if exists redes_pontos_semed on public.redes;
create trigger redes_pontos_semed before update on public.redes for each row execute function public.redes_pontos_semed();
create or replace function public.definir_pontos_rede(p_rede uuid, p_pontos int[]) returns void language plpgsql security definer set search_path = public as $$
begin
  if not (eh_admin() or eh_semed(p_rede, array['gestao'])) then raise exception 'Só a SEMED (gestão) altera a distribuição de pontos.'; end if;
  update redes set pontos = p_pontos where id = p_rede;
end $$;
grant execute on function public.definir_pontos_rede(uuid, int[]) to authenticated;

-- ===== 7) SEMED bloqueia ou libera o registro do trimestre na rede =====
alter table public.trimestres add column if not exists trava text not null default 'auto' check (trava in ('auto', 'bloqueado', 'liberado'));
create or replace function public.diario_travado(p_turma uuid, p_comp uuid, p_ano int, p_tri int) returns boolean language sql stable security definer set search_path = public as $$
  with t as (select * from trimestres where rede_id = rede_da_turma(p_turma) and ano_letivo = p_ano and numero = p_tri),
       f as (select estado from diario_fechamentos where turma_id = p_turma and componente_id = p_comp and ano_letivo = p_ano and trimestre = p_tri)
  select case
    when (select trava from t) = 'bloqueado' then true
    when (select estado from f) = 'conferido' then true
    when (select estado from f) = 'desbloqueado' or (select trava from t) = 'liberado' then false
    else coalesce((select (now() at time zone 'America/Sao_Paulo')::date > t.fim + coalesce(r.dias_encerramento, 7) from t join redes r on r.id = t.rede_id), false)
  end
$$;
create or replace function public.definir_trava_trimestre(p_rede uuid, p_ano int, p_tri int, p_trava text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not (eh_admin() or eh_semed(p_rede, array['gestao'])) then raise exception 'Só a SEMED (gestão) bloqueia ou libera o trimestre.'; end if;
  update trimestres set trava = p_trava where rede_id = p_rede and ano_letivo = p_ano and numero = p_tri;
  if not found then raise exception 'Trimestre não cadastrado para esta rede.'; end if;
end $$;
grant execute on function public.definir_trava_trimestre(uuid, int, int, text) to authenticated;

-- ===== 6) Painel da rede =====
-- Distorção idade-série (critério do Inep): 2 anos ou mais acima da idade recomendada; 1º ano = 6 anos completos até 31/03
-- (Resolução CNE/CEB nº 2/2018). Nota abaixo de 60% do trimestre (Regimento, art. 137) e frequência geral abaixo de 75% (LDB, art. 24, VI).
create or replace function public.painel_rede(p_rede uuid, p_ano int) returns table (escola_id uuid, escola text, alunos int, com_nascimento int, distorcao int, nota_baixa int, faltosos int)
language sql stable security definer set search_path = public as $$
  with esc as (select e.id, e.nome from escolas e where e.rede_id = p_rede and (eh_admin() or eh_semed(p_rede) or cuida_escola(e.id))),
  al as (
    select t.escola_id, a.id, coalesce(es.data_nascimento, a.nascimento) nasc, substring(coalesce(t.serie, t.nome) from '^\s*(\d+)')::int serie
      from alunos a join turmas t on t.id = a.turma_id left join estudantes es on es.id = a.estudante_id
     where a.ativo and t.ano_letivo = p_ano and t.escola_id in (select id from esc)
  ),
  nt as (
    select distinct l.aluno_id from notas_avaliacoes av join notas_lancamentos l on l.avaliacao_id = av.id
     where av.ano_letivo = p_ano and av.turma_id in (select t.id from turmas t where t.escola_id in (select id from esc))
     group by l.aluno_id, av.turma_id, av.componente_id, av.trimestre
    having count(*) = (select count(*) from notas_avaliacoes x where x.turma_id = av.turma_id and x.componente_id = av.componente_id and x.ano_letivo = p_ano and x.trimestre = av.trimestre)
       and greatest(sum(l.nota), coalesce((select r.nota from notas_recuperacao r where r.turma_id = av.turma_id and r.componente_id = av.componente_id and r.ano_letivo = p_ano and r.trimestre = av.trimestre and r.aluno_id = l.aluno_id), 0))
           < pontos_trimestre(av.trimestre, av.turma_id) * 0.6
  ),
  fr as (
    select a.id, sum(d.aulas) aulas, coalesce(sum(f.faltas), 0) faltas
      from al a join alunos x on x.id = a.id join diario_aulas d on d.turma_id = x.turma_id
      left join diario_faltas f on f.aula_id = d.id and f.aluno_id = a.id
     group by a.id
  )
  select e.id, e.nome,
         (select count(*) from al where al.escola_id = e.id)::int,
         (select count(*) from al where al.escola_id = e.id and nasc is not null)::int,
         (select count(*) from al where al.escola_id = e.id and nasc is not null and serie between 1 and 9
            and date_part('year', age(make_date(p_ano, 3, 31), nasc)) >= serie + 5 + 2)::int,
         (select count(*) from al where al.escola_id = e.id and al.id in (select aluno_id from nt))::int,
         (select count(*) from al join fr on fr.id = al.id where al.escola_id = e.id and fr.aulas > 0 and (fr.aulas - fr.faltas)::numeric / fr.aulas < 0.75)::int
    from esc e order by e.nome
$$;
grant execute on function public.painel_rede(uuid, int) to authenticated;

-- ===== 9) Inconsistências para o sino da equipe gestora =====
create or replace function public.inconsistencias(p_escola uuid, p_ano int) returns table (tipo text, quantidade int, onde text)
language sql stable security definer set search_path = public as $$
  select * from (
    select 'Turma sem aluno cadastrado' t, count(*)::int q, '/turmas' o from turmas t
     where t.escola_id = p_escola and t.ano_letivo = p_ano and not exists (select 1 from alunos a where a.turma_id = t.id and a.ativo)
    union all
    select 'Turma sem professor vinculado', count(*)::int, '/turmas' from turmas t
     where t.escola_id = p_escola and t.ano_letivo = p_ano and not exists (select 1 from vinculos v where v.turma_id = t.id)
    union all
    select 'Aluno sem data de nascimento (painel de distorção idade-série)', count(*)::int, '/alunos' from alunos a join turmas t on t.id = a.turma_id
     left join estudantes es on es.id = a.estudante_id
     where t.escola_id = p_escola and t.ano_letivo = p_ano and a.ativo and coalesce(es.data_nascimento, a.nascimento) is null
    union all
    select 'Aluno com o mesmo nome em duas turmas', count(*)::int, '/alunos' from (
      select upper(a.nome) from alunos a join turmas t on t.id = a.turma_id
       where t.escola_id = p_escola and t.ano_letivo = p_ano and a.ativo group by 1 having count(*) > 1) d
    union all
    select 'Aluno com laudo e sem PEI no ano', count(*)::int, '/educacao-especial' from alunos_laudos l join alunos a on a.id = l.aluno_id join turmas t on t.id = a.turma_id
     where t.escola_id = p_escola and t.ano_letivo = p_ano and a.ativo and not exists (select 1 from alunos_pei p where p.aluno_id = a.id and p.ano_letivo = p_ano)
    union all
    select 'Conselho de classe não registrado (trimestre encerrado)', count(*)::int, '/conselho' from turmas t
      join trimestres tr on tr.rede_id = rede_da_turma(t.id) and tr.ano_letivo = p_ano and tr.fim < (now() at time zone 'America/Sao_Paulo')::date
     where t.escola_id = p_escola and t.ano_letivo = p_ano
       and not exists (select 1 from conselhos_classe c where c.turma_id = t.id and c.ano_letivo = p_ano and c.etapa = tr.numero)
  ) x where cuida_escola(p_escola) and x.q > 0
$$;
grant execute on function public.inconsistencias(uuid, int) to authenticated;
