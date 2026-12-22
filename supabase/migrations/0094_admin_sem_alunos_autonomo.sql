-- DUCAI 0094 (autorizado pelo usuário, 22/12/2026): o administrador da plataforma deixa de ler e alterar
-- os alunos das turmas próprias (uso autônomo). Nas turmas da rede nada muda para ele nem para o pedagogo.
create or replace function public.admin_da_turma_rede(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select eh_admin() and exists (select 1 from turmas where id = p_turma and dono_id is null)
$$;
revoke execute on function public.admin_da_turma_rede(uuid) from public, anon;
grant execute on function public.admin_da_turma_rede(uuid) to authenticated;
alter policy alunos_ler on public.alunos using (
  public.admin_da_turma_rede(turma_id)
  or exists (select 1 from public.turmas t where t.id = turma_id and public.eh_pedagogo_da(t.escola_id))
  or exists (select 1 from public.vinculos v where v.turma_id = alunos.turma_id and v.professor_id = auth.uid()));
alter policy alunos_gerir on public.alunos
  using (public.admin_da_turma_rede(turma_id) or exists (select 1 from public.turmas t where t.id = turma_id and public.eh_pedagogo_da(t.escola_id)))
  with check (public.admin_da_turma_rede(turma_id) or exists (select 1 from public.turmas t where t.id = turma_id and public.eh_pedagogo_da(t.escola_id)));
select 'ok' as resultado;
