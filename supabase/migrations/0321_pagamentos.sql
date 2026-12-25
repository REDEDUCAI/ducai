-- DUCAI 0321 (pedido do usuário, 25/12/2026): pagamentos dos planos. Pix (AbacatePay) e cartão (Mercado Pago).
-- A venda nasce FECHADA (planos_config.vendas = false): só a administração consegue testar.
alter table public.planos_config add column if not exists vendas boolean not null default false;
create table if not exists public.pagamentos (
  id uuid primary key default gen_random_uuid(), perfil_id uuid not null references public.perfis(id) on delete cascade,
  plano text not null check (plano in ('pago', 'premium')), periodo text not null check (periodo in ('mes', 'tri', 'ano')),
  meio text not null check (meio in ('pix', 'cartao')), valor numeric(8,2) not null, id_externo text, criado_em timestamptz not null default now());
-- Uma linha por cobrança confirmada (a mesma nunca libera duas vezes)
create table if not exists public.pagamentos_confirmados (
  chave text primary key, pedido_id uuid not null references public.pagamentos(id) on delete cascade, ate date, em timestamptz not null default now());
alter table public.pagamentos enable row level security;
alter table public.pagamentos_confirmados enable row level security;
revoke all on public.pagamentos, public.pagamentos_confirmados from anon, authenticated;
grant select on public.pagamentos to authenticated;
drop policy if exists pagamentos_ler on public.pagamentos;
create policy pagamentos_ler on public.pagamentos for select to authenticated using (perfil_id = auth.uid() or public.eh_admin());

create or replace function public.vendas_abertas() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select vendas from planos_config), false) or coalesce(eh_admin(), false)
$$;
-- O preço é decidido aqui, nunca pela tela
create or replace function public.novo_pedido(p_plano text, p_periodo text, p_meio text) returns public.pagamentos language plpgsql security definer set search_path = public as $$
declare r pagamentos; v numeric;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if not vendas_abertas() then raise exception 'Os planos pagos ainda não estão à venda.'; end if;
  v := case p_plano || '/' || p_periodo when 'pago/mes' then 9.70 when 'pago/tri' then 27.65 when 'pago/ano' then 104.76
    when 'premium/mes' then 19.70 when 'premium/tri' then 56.15 when 'premium/ano' then 212.76 end;
  if v is null or p_meio not in ('pix', 'cartao') then raise exception 'Plano inválido.'; end if;
  if (select count(*) from pagamentos where perfil_id = auth.uid() and criado_em > now() - interval '1 hour') >= 10 then
    raise exception 'Muitas tentativas. Aguarde um pouco.'; end if;
  insert into pagamentos (perfil_id, plano, periodo, meio, valor) values (auth.uid(), p_plano, p_periodo, p_meio, v) returning * into r;
  return r;
end $$;
-- Só o servidor chama, depois de conferir o pagamento direto no AbacatePay ou no Mercado Pago
create or replace function public.liberar_plano(p_pedido uuid, p_chave text) returns date language plpgsql security definer set search_path = public as $$
declare p pagamentos; a assinaturas; hoje date := (now() at time zone 'America/Sao_Paulo')::date; novo date;
begin
  select * into p from pagamentos where id = p_pedido for update;
  if p.id is null then raise exception 'Pedido não encontrado.'; end if;
  if exists (select 1 from pagamentos_confirmados where chave = p_chave) then return (select ate from pagamentos_confirmados where chave = p_chave); end if;
  select * into a from assinaturas where perfil_id = p.perfil_id for update;
  -- Mesmo plano em vigor: soma ao que já foi pago. Plano sem prazo (dado pela administração) não é alterado.
  if a.perfil_id is not null and a.ate is null then novo := null;
  else
    novo := (case when a.plano = p.plano and a.ate >= hoje then a.ate else hoje end + case p.periodo when 'mes' then interval '1 month' when 'tri' then interval '3 months' else interval '1 year' end)::date;
    insert into assinaturas (perfil_id, plano, ate) values (p.perfil_id, p.plano, novo)
      on conflict (perfil_id) do update set plano = excluded.plano, ate = excluded.ate, definida_por = null;
  end if;
  insert into pagamentos_confirmados (chave, pedido_id, ate) values (p_chave, p.id, novo);
  return novo;
end $$;
revoke execute on function public.vendas_abertas(), public.novo_pedido(text, text, text), public.liberar_plano(uuid, text) from public, anon, authenticated;
grant execute on function public.vendas_abertas() to anon, authenticated;
grant execute on function public.novo_pedido(text, text, text) to authenticated;
grant execute on function public.liberar_plano(uuid, text) to service_role;
grant select, update on public.pagamentos to service_role;
select 'ok' as resultado;
