-- DUCAI 0331 (pedido do usuário, 25/12/2026): a administração corrige o nome de uma conta. Aditiva.
create or replace function public.definir_nome(p_alvo uuid, p_nome text) returns void language plpgsql security definer set search_path = public as $$
declare antigo text;
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  if length(trim(coalesce(p_nome, ''))) not between 3 and 120 then raise exception 'Informe o nome com 3 a 120 letras.'; end if;
  select nome into antigo from perfis where id = p_alvo;
  if not found then raise exception 'Conta não encontrada.'; end if;
  update perfis set nome = trim(p_nome) where id = p_alvo;
  perform anotar_admin(p_alvo, 'Mudou o nome de ' || antigo || ' para ' || trim(p_nome));
end $$;
revoke execute on function public.definir_nome(uuid, text) from public, anon;
grant execute on function public.definir_nome(uuid, text) to authenticated;
