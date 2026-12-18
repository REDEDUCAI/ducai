-- Busca Ativa: acompanhamento de alunos com faltas elevadas
-- Referências: LDB art. 12, VIII (notificar Conselho Tutelar, juiz e Ministério Público quando as faltas passam de 30% do percentual permitido em lei, ou seja, 7,5% das aulas)
-- e ECA art. 56, II (dirigentes comunicam ao Conselho Tutelar a reiteração de faltas injustificadas e a evasão escolar).
create table if not exists public.busca_ativa (
  id uuid primary key default gen_random_uuid(),
  aluno_id uuid not null unique references public.alunos(id) on delete cascade,
  turma_id uuid not null references public.turmas(id) on delete cascade,
  nivel text not null default 'observacao' check (nivel in ('observacao', 'alerta', 'encaminhado')),
  criado_por uuid default auth.uid() references public.perfis(id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create table if not exists public.busca_ativa_acoes (
  id uuid primary key default gen_random_uuid(),
  caso_id uuid not null references public.busca_ativa(id) on delete cascade,
  data date not null default current_date,
  tipo text not null check (tipo in ('acao', 'contato_familia', 'resposta_familia', 'retorno', 'providencia', 'encaminhamento')),
  descricao text not null check (length(btrim(descricao)) >= 5),
  orgao text,
  autor_id uuid default auth.uid() references public.perfis(id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists busca_ativa_acoes_caso on public.busca_ativa_acoes (caso_id, data);
alter table public.busca_ativa enable row level security;
alter table public.busca_ativa_acoes enable row level security;
-- Só a gestão da turma (pedagogo, secretaria, admin) vê e registra: dados pessoais de criança e adolescente (LGPD art. 14)
drop policy if exists busca_ativa_gestao on public.busca_ativa;
create policy busca_ativa_gestao on public.busca_ativa for all to authenticated using (public.gere_turma(turma_id)) with check (public.gere_turma(turma_id));
drop policy if exists busca_ativa_acoes_gestao on public.busca_ativa_acoes;
create policy busca_ativa_acoes_gestao on public.busca_ativa_acoes for all to authenticated
  using (exists (select 1 from public.busca_ativa b where b.id = caso_id and public.gere_turma(b.turma_id)))
  with check (exists (select 1 from public.busca_ativa b where b.id = caso_id and public.gere_turma(b.turma_id)));
grant select, insert, update, delete on public.busca_ativa, public.busca_ativa_acoes to authenticated;

-- Frequência geral por aluno (todas as disciplinas + faltas iniciais) nas turmas que a pessoa gere
create or replace function public.busca_ativa_frequencia()
returns table (aluno_id uuid, aluno text, turma_id uuid, turma text, aulas int, faltas int, pct_faltas numeric, caso_id uuid, nivel text)
language sql stable security definer set search_path = public as $$
  with al as (
    select a.id, a.nome, a.turma_id from alunos a join turmas t on t.id = a.turma_id
     where a.ativo and t.dono_id is null and gere_turma(a.turma_id)
  ),
  au as (select turma_id, sum(aulas)::int aulas from diario_aulas where turma_id in (select turma_id from al) group by 1),
  fa as (
    select f.aluno_id, sum(f.faltas)::int faltas from diario_faltas f join diario_aulas d on d.id = f.aula_id
     where f.aluno_id in (select id from al) group by 1
  ),
  ini as (select aluno_id, sum(coalesce(faltas, 0))::int faltas from notas_iniciais where aluno_id in (select id from al) group by 1)
  select al.id, al.nome, al.turma_id, t.nome, coalesce(au.aulas, 0),
         coalesce(fa.faltas, 0) + coalesce(ini.faltas, 0),
         case when coalesce(au.aulas, 0) > 0 then round(100.0 * (coalesce(fa.faltas, 0) + coalesce(ini.faltas, 0)) / au.aulas, 1) else 0 end,
         b.id, b.nivel
    from al join turmas t on t.id = al.turma_id
    left join au on au.turma_id = al.turma_id left join fa on fa.aluno_id = al.id left join ini on ini.aluno_id = al.id
    left join busca_ativa b on b.aluno_id = al.id
$$;
grant execute on function public.busca_ativa_frequencia() to authenticated;

-- Alerta para o sino do pedagogo: alunos acima de 7,5% de faltas ainda sem caso aberto
create or replace function public.busca_ativa_alertas() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.busca_ativa_frequencia() where pct_faltas > 7.5 and caso_id is null
$$;
grant execute on function public.busca_ativa_alertas() to authenticated;
select 'ok';
