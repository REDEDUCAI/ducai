-- DUCAI 0120 (pedido do usuário, 22/12/2026): DUCAI Sala.
-- sala_atividades: uma atividade (palavras com dicas + questões do banco) serve ao quiz, à forca, à cruzadinha e à Roleta de Palavras.
-- sala_placares: equipes e pontos do professor, por turma ou sem turma. Guarda só o código do aluno, nunca o nome. Não é nota nem ranking.
create table if not exists public.sala_atividades (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid default auth.uid() references public.perfis(id) on delete cascade,
  modelo boolean not null default false,
  titulo text not null check (length(trim(titulo)) between 1 and 120),
  componente_id uuid references public.componentes(id), ano int check (ano between 1 and 12),
  palavras jsonb not null default '[]' check (jsonb_typeof(palavras) = 'array' and jsonb_array_length(palavras) <= 40 and length(palavras::text) <= 40000),
  questoes uuid[] not null default '{}' check (cardinality(questoes) <= 40),
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  check (modelo or autor_id is not null));
create index if not exists sala_atividades_autor on public.sala_atividades (autor_id);
create unique index if not exists sala_modelo_titulo on public.sala_atividades (titulo) where modelo;
alter table public.sala_atividades enable row level security;
-- Cada professor vê e altera só as próprias atividades. Os modelos prontos são da DUCAI: só leitura.
drop policy if exists sala_ler on public.sala_atividades;
create policy sala_ler on public.sala_atividades for select to authenticated using (modelo or autor_id = auth.uid());
drop policy if exists sala_criar on public.sala_atividades;
create policy sala_criar on public.sala_atividades for insert to authenticated with check (autor_id = auth.uid() and not modelo);
drop policy if exists sala_editar on public.sala_atividades;
create policy sala_editar on public.sala_atividades for update to authenticated using (autor_id = auth.uid() and not modelo) with check (autor_id = auth.uid() and not modelo);
drop policy if exists sala_apagar on public.sala_atividades;
create policy sala_apagar on public.sala_atividades for delete to authenticated using (autor_id = auth.uid() and not modelo);
revoke all on public.sala_atividades from anon;
grant select, insert, update, delete on public.sala_atividades to authenticated;

create table if not exists public.sala_placares (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  turma_id uuid references public.turmas(id) on delete cascade,
  equipes jsonb not null default '[]' check (jsonb_typeof(equipes) = 'array' and jsonb_array_length(equipes) <= 8 and length(equipes::text) <= 12000),
  atualizado_em timestamptz not null default now(),
  unique nulls not distinct (autor_id, turma_id));
alter table public.sala_placares enable row level security;
drop policy if exists sala_placar_dono on public.sala_placares;
create policy sala_placar_dono on public.sala_placares for all to authenticated using (autor_id = auth.uid())
  with check (autor_id = auth.uid() and (turma_id is null or exists (select 1 from public.turmas t where t.id = turma_id)));
revoke all on public.sala_placares from anon;
grant select, insert, update, delete on public.sala_placares to authenticated;
