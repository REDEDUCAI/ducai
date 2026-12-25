-- DUCAI 0320 (pedido do usuário, 24/12/2026): planos Grátis, Básico (chave 'pago') e Premium, com a administração
-- marcando o que cada um acessa, e uma marca para as redes (hoje com tudo liberado). Sem cobrança.
-- Os limites continuam como estão em planos_config.ativo (desligados): nada muda para as contas.
alter table public.planos_limites add column if not exists rede boolean not null default true;
alter table public.planos_limites add column if not exists quantidade boolean not null default false;
update public.planos_limites set quantidade = recurso in ('escolas', 'turmas', 'provas_turma_trimestre', 'sala_atividades');
-- Pedido do usuário, 24/12: Grátis com 5 turmas ativas
update public.planos_limites set gratis = 5 where recurso = 'turmas';

-- Mesma regra da tela (src/lib/modo.js): quem está trabalhando pela escola ou pela rede
create or replace function public.em_rede() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (p.escola_id is not null or exists (select 1 from semed_membros s where s.perfil_id = p.id))
      and p.modo_trabalho is distinct from 'autonomo' and e.modo is distinct from 'avulsa'
    from perfis p left join escolas e on e.id = p.escola_id where p.id = auth.uid()), false)
$$;
-- Limite do plano da Conta Pessoal
create or replace function public.limite_pessoal(p_recurso text) returns int language sql stable security definer set search_path = public as $$
  select case when not coalesce((select ativo from planos_config), false) then null
    else (select case meu_plano() when 'premium' then premium when 'pago' then pago else gratis end from planos_limites where recurso = p_recurso) end
$$;
-- Limite em vigor: na rede não há quantidade, só o que foi desmarcado para as redes
create or replace function public.limite_plano(p_recurso text) returns int language sql stable security definer set search_path = public as $$
  select case when not em_rede() then limite_pessoal(p_recurso)
    when coalesce((select ativo from planos_config), false) and exists (select 1 from planos_limites where recurso = p_recurso and not rede) then 0 end
$$;
-- Escolas, turmas e provas contadas aqui são sempre da Conta Pessoal, seja qual for o vínculo em uso
create or replace function public.barrar_limite(p_recurso text, p_atual bigint) returns void language plpgsql stable security definer set search_path = public as $$
declare lim int := case when p_recurso in ('escolas', 'turmas', 'provas_turma_trimestre') then limite_pessoal(p_recurso) else limite_plano(p_recurso) end;
begin
  if lim is null or p_atual < lim then return; end if;
  if lim = 0 then raise exception 'Este recurso não faz parte do seu plano.'; end if;
  raise exception 'Limite do seu plano: % (%). O que você já criou continua guardado.', lim, (select lower(nome) from planos_limites where recurso = p_recurso);
end $$;

-- Evidências, recomposição e coerência também são travadas no banco (só registro novo)
create or replace function public.limite_recurso() returns trigger language plpgsql security definer set search_path = public as $$
begin perform barrar_limite(tg_argv[0], 0); return new; end $$;
drop trigger if exists limite_recurso on public.evidencias;
create trigger limite_recurso before insert on public.evidencias for each row execute function public.limite_recurso('evidencias');
drop trigger if exists limite_recurso on public.intervencoes;
create trigger limite_recurso before insert on public.intervencoes for each row execute function public.limite_recurso('recomposicao');
drop trigger if exists limite_recurso on public.coerencia_decisoes;
create trigger limite_recurso before insert on public.coerencia_decisoes for each row execute function public.limite_recurso('coerencia');

-- Administração: o que cada plano acessa. Vazio = sem limite; 0 = não incluído.
create or replace function public.salvar_limite(p_recurso text, p_gratis int, p_pago int, p_premium int, p_rede boolean) returns void language plpgsql security definer set search_path = public as $$
declare q boolean;
begin
  if not eh_admin() then raise exception 'Só a administração.'; end if;
  select quantidade into q from planos_limites where recurso = p_recurso;
  if q is null then raise exception 'Recurso desconhecido.'; end if;
  if least(p_gratis, p_pago, p_premium) < 0 or (not q and greatest(p_gratis, p_pago, p_premium) > 0) then raise exception 'Valor inválido.'; end if;
  update planos_limites set gratis = p_gratis, pago = p_pago, premium = p_premium, rede = p_rede or q where recurso = p_recurso;
end $$;
revoke execute on function public.em_rede(), public.limite_pessoal(text), public.limite_plano(text), public.barrar_limite(text, bigint), public.limite_recurso() from public, anon;
revoke execute on function public.limite_pessoal(text), public.barrar_limite(text, bigint), public.limite_recurso() from authenticated;
revoke execute on function public.salvar_limite(text, int, int, int, boolean) from public, anon;
grant execute on function public.em_rede(), public.limite_plano(text), public.salvar_limite(text, int, int, int, boolean) to authenticated;
select 'ok' as resultado;
