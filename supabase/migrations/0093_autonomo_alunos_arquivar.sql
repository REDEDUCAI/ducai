-- DUCAI 0093 (autorizado pelo usuário, 22/12/2026): conta autônoma. Aditiva.
-- 1) O dono da turma própria inclui, edita e exclui os alunos dela. Sem ligação com cadastro ou histórico de escola.
create or replace function public.dona_da_turma(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from turmas where id = p_turma and dono_id = auth.uid())
$$;
revoke execute on function public.dona_da_turma(uuid) from public, anon;
grant execute on function public.dona_da_turma(uuid) to authenticated;
drop policy if exists alunos_dono on public.alunos;
create policy alunos_dono on public.alunos for all to authenticated
  using (public.dona_da_turma(turma_id))
  with check (public.dona_da_turma(turma_id) and origem_id is null and estudante_id is null);
-- 2) Turma própria pode ser arquivada: sai das listas e guarda planos, provas e alunos.
alter table public.turmas add column if not exists arquivada boolean not null default false;
select 'ok' as resultado;
