-- DUCAI 0005: trimestres, plano trimestral e plano semanal.
-- Habilidades BNCC ficam em arquivos estáticos (public/bncc); aqui guardamos só os códigos.
create table public.trimestres (
  ano_letivo int not null,
  numero int not null check (numero between 1 and 3),
  inicio date not null,
  fim date not null,
  primary key (ano_letivo, numero)
);
-- Calendário Escolar 2027 (SEMED Guarapari). Ajustar se sair nova versão.
insert into public.trimestres values (2027,1,'2027-02-03','2027-05-13'),(2027,2,'2027-05-17','2027-08-27'),(2027,3,'2027-08-31','2027-12-17');

create table public.planos_trimestrais (
  id uuid primary key default gen_random_uuid(),
  professor_id uuid not null references public.perfis(id),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  ano_letivo int not null,
  trimestre int not null check (trimestre between 1 and 3),
  habilidades text[] not null default '{}',
  objetivos text, metodologia text, recursos text, avaliacao text,
  status text not null default 'rascunho' check (status in ('rascunho','enviado')),
  observacao_pedagogo text,
  atualizado_em timestamptz not null default now(),
  unique (turma_id, componente_id, ano_letivo, trimestre)
);

create table public.planos_semanais (
  id uuid primary key default gen_random_uuid(),
  plano_trimestral_id uuid references public.planos_trimestrais(id) on delete set null,
  professor_id uuid not null references public.perfis(id),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  semana_inicio date not null,
  habilidades text[] not null default '{}',
  conteudos text, atividades text, recursos text, avaliacao text,
  aulas_previstas int,
  status text not null default 'rascunho' check (status in ('rascunho','enviado')),
  observacao_pedagogo text,
  atualizado_em timestamptz not null default now(),
  unique (turma_id, componente_id, semana_inicio)
);

create function public.leciona(turma uuid, componente uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.vinculos where professor_id = auth.uid() and turma_id = turma and componente_id = componente)
$$;
create function public.gere_turma(turma uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.eh_admin() or exists (select 1 from public.turmas t where t.id = turma and public.eh_pedagogo_da(t.escola_id))
$$;

alter table public.trimestres enable row level security;
alter table public.planos_trimestrais enable row level security;
alter table public.planos_semanais enable row level security;

create policy trimestres_ler on public.trimestres for select to authenticated using (true);
create policy trimestres_admin on public.trimestres for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

create policy pt_ler on public.planos_trimestrais for select to authenticated using (professor_id = auth.uid() or public.gere_turma(turma_id));
create policy pt_criar on public.planos_trimestrais for insert to authenticated with check (professor_id = auth.uid() and public.leciona(turma_id, componente_id));
create policy pt_editar on public.planos_trimestrais for update to authenticated
  using (professor_id = auth.uid() or public.gere_turma(turma_id)) with check (professor_id = auth.uid() or public.gere_turma(turma_id));
create policy pt_apagar on public.planos_trimestrais for delete to authenticated using (professor_id = auth.uid() and status = 'rascunho');

create policy ps_ler on public.planos_semanais for select to authenticated using (professor_id = auth.uid() or public.gere_turma(turma_id));
create policy ps_criar on public.planos_semanais for insert to authenticated with check (professor_id = auth.uid() and public.leciona(turma_id, componente_id));
create policy ps_editar on public.planos_semanais for update to authenticated
  using (professor_id = auth.uid() or public.gere_turma(turma_id)) with check (professor_id = auth.uid() or public.gere_turma(turma_id));
create policy ps_apagar on public.planos_semanais for delete to authenticated using (professor_id = auth.uid() and status = 'rascunho');

grant select on public.trimestres to authenticated;
grant insert, update, delete on public.trimestres to authenticated;
grant select, insert, update, delete on public.planos_trimestrais, public.planos_semanais to authenticated;
grant execute on function public.leciona(uuid, uuid), public.gere_turma(uuid) to authenticated;
