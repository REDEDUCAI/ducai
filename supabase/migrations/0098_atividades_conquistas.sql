-- DUCAI 0098 (pedido do usuário, 22/12/2026): atividades e conquistas na turma própria (Conta Pessoal).
-- Só o dono da turma vê. Sem pontos, sem ranking e sem relação com o Programa Nota 10.
create table if not exists public.turma_atividades (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  tipo text not null check (tipo in ('atividade', 'conquista')),
  nome text not null check (length(trim(nome)) between 1 and 80),
  data date, alunos uuid[] not null default '{}', criado_em timestamptz not null default now());
create index if not exists turma_atividades_turma on public.turma_atividades (turma_id);
alter table public.turma_atividades enable row level security;
drop policy if exists turma_atividades_dono on public.turma_atividades;
create policy turma_atividades_dono on public.turma_atividades for all to authenticated using (public.dona_da_turma(turma_id)) with check (public.dona_da_turma(turma_id));
revoke all on public.turma_atividades from anon;
grant select, insert, update, delete on public.turma_atividades to authenticated;
create or replace function public.limite_conquistas() returns trigger language plpgsql security definer set search_path = public as $$
begin perform barrar_limite('conquistas', 0); return new; end $$;
revoke execute on function public.limite_conquistas() from public, anon, authenticated;
drop trigger if exists limite_conquistas on public.turma_atividades;
create trigger limite_conquistas before insert on public.turma_atividades for each row execute function public.limite_conquistas();
select 'ok' as resultado;
