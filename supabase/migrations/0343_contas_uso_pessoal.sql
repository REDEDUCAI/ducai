-- Retaguarda: quem usa a Conta Pessoal aparece em Contas Pessoais mesmo quando também tem vínculo com escola ou rede
create or replace function public.contas_uso_pessoal() returns setof uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  return query
    select p.id from perfis p
    where p.escola_id is null or p.modo_trabalho = 'autonomo'
       or exists (select 1 from turmas t where t.dono_id = p.id)
       or exists (select 1 from assinaturas a where a.perfil_id = p.id);
end $$;
revoke execute on function public.contas_uso_pessoal() from public, anon;
grant execute on function public.contas_uso_pessoal() to authenticated;
