-- DUCAI 0027: admin vê quem já confirmou o e-mail (autorizar só depois da confirmação)
create or replace function public.usuarios_confirmacao() returns table(id uuid, confirmado boolean)
language sql stable security definer set search_path = public, auth as $$
  select u.id, u.email_confirmed_at is not null from auth.users u where public.eh_admin() $$;
grant execute on function public.usuarios_confirmacao() to authenticated;
