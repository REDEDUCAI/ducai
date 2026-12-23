-- DUCAI 0267 (pedido do usuário, 23/12/2026): controle dos e-mails de compartilhamento de documentos.
-- Só a função do servidor (service_role) grava e consulta; ninguém mais acessa.
create table if not exists public.documento_avisos (
  id bigint generated always as identity primary key,
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  documento_id uuid not null references public.documentos(id) on delete cascade,
  email text not null, em timestamptz not null default now());
create index if not exists documento_avisos_perfil on public.documento_avisos (perfil_id, em);
alter table public.documento_avisos enable row level security;
revoke all on public.documento_avisos from anon, authenticated;

-- Devolve falso quando passou do limite; senão, registra o aviso
create or replace function public.registrar_aviso_documento(p_perfil uuid, p_documento uuid, p_email text) returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_perfil::text));
  if exists (select 1 from documento_avisos where perfil_id = p_perfil and documento_id = p_documento and email = p_email and em > now() - interval '1 hour')
    or (select count(*) from documento_avisos where perfil_id = p_perfil and em > now() - interval '1 day') >= 20 then return false; end if;
  insert into documento_avisos (perfil_id, documento_id, email) values (p_perfil, p_documento, p_email);
  return true;
end $$;
revoke execute on function public.registrar_aviso_documento(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.registrar_aviso_documento(uuid, uuid, text) to service_role;
select 'ok' as resultado;
