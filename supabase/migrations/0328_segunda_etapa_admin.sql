-- DUCAI 0328 (pedido do usuário, 25/12/2026): retaguarda, etapa 5. Segunda etapa no login do administrador.
-- Quem não ativou o aplicativo autenticador continua entrando como antes. Quem ativou só tem os poderes
-- de administração depois de informar o código (sessão aal2).
-- Recuperação (celular perdido): no painel do Supabase, remover o fator da conta, ou no SQL Editor:
--   delete from auth.mfa_factors where user_id = (select id from auth.users where email = 'E-MAIL DA CONTA');
create or replace function public.segunda_etapa_ok() returns boolean language sql stable security definer set search_path = public, auth as $$
  select coalesce(auth.jwt()->>'aal', '') = 'aal2'
    or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified')
$$;
revoke execute on function public.segunda_etapa_ok() from public;
grant execute on function public.segunda_etapa_ok() to anon, authenticated;

create or replace function public.eh_admin() returns boolean
language sql stable as $$ select coalesce(public.meu_papel() = 'admin', false) and public.segunda_etapa_ok() $$;
