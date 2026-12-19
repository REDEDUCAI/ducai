-- Fale conosco (pedido do usuário, 19/12/2026): formulário na página inicial grava aqui; o admin lê em Administração › Mensagens.
-- Sem custo (sem serviço de e-mail). Visitante só envia pela função (limite contra abuso); só o admin lê. Aditiva.
create table if not exists public.contatos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  email text not null,
  telefone text,
  assunto text,
  mensagem text not null,
  criado_em timestamptz not null default now(),
  lida boolean not null default false,
  observacao text
);
alter table public.contatos enable row level security;
drop policy if exists contatos_admin on public.contatos;
create policy contatos_admin on public.contatos for all to authenticated using (eh_admin()) with check (eh_admin());
grant select, update, delete on public.contatos to authenticated;

create or replace function public.enviar_contato(p_nome text, p_email text, p_telefone text, p_assunto text, p_mensagem text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if length(trim(coalesce(p_nome, ''))) < 2 or length(p_nome) > 120 then raise exception 'Informe seu nome.'; end if;
  if coalesce(p_email, '') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(p_email) > 160 then raise exception 'Informe um e-mail válido.'; end if;
  if length(trim(coalesce(p_mensagem, ''))) < 5 or length(p_mensagem) > 3000 then raise exception 'Escreva a mensagem (até 3.000 caracteres).'; end if;
  if (select count(*) from contatos where lower(email) = lower(trim(p_email)) and criado_em > now() - interval '1 hour') >= 3
     or (select count(*) from contatos where criado_em > now() - interval '1 hour') >= 40 then
    raise exception 'Muitas mensagens em pouco tempo. Tente de novo mais tarde.'; end if;
  insert into contatos (nome, email, telefone, assunto, mensagem)
  values (trim(p_nome), lower(trim(p_email)), left(trim(coalesce(p_telefone, '')), 30), left(trim(coalesce(p_assunto, '')), 60), trim(p_mensagem));
end $$;
revoke execute on function public.enviar_contato(text, text, text, text, text) from public;
grant execute on function public.enviar_contato(text, text, text, text, text) to anon, authenticated;
