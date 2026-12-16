-- DUCAI 0004: alunos por turma. Dados mínimos (LGPD, art. 14): nome, número de chamada e situação.
create table public.alunos (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  numero int,
  nome text not null,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create index alunos_turma on public.alunos (turma_id);

alter table public.alunos enable row level security;

create policy alunos_ler on public.alunos for select to authenticated using (
  public.eh_admin()
  or exists (select 1 from public.turmas t where t.id = turma_id and public.eh_pedagogo_da(t.escola_id))
  or exists (select 1 from public.vinculos v where v.turma_id = alunos.turma_id and v.professor_id = auth.uid())
);
create policy alunos_gerir on public.alunos for all to authenticated
  using (public.eh_admin() or exists (select 1 from public.turmas t where t.id = turma_id and public.eh_pedagogo_da(t.escola_id)))
  with check (public.eh_admin() or exists (select 1 from public.turmas t where t.id = turma_id and public.eh_pedagogo_da(t.escola_id)));

grant select, insert, update, delete on public.alunos to authenticated;
