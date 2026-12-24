-- DUCAI 0302 (aprovado pelo usuário em 24/12/2026): o professor da turma vê o NOME do pedagogo supervisor
-- e do orientador. Só o nome; os demais dados do perfil continuam protegidos.
create or replace function public.nomes_equipe_turma(p_turma uuid) returns table (id uuid, nome text)
language sql stable security definer set search_path = public as $$
  select p.id, p.nome from turmas t join perfis p on p.id in (t.pedagogo_id, t.orientador_id)
   where t.id = p_turma and t.dono_id is null and (tem_vinculo_turma(t.id) or cuida_escola(t.escola_id))
$$;
revoke execute on function public.nomes_equipe_turma(uuid) from public, anon;
grant execute on function public.nomes_equipe_turma(uuid) to authenticated;
