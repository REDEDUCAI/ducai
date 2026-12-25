-- DUCAI 0324 (pedido do usuário, 25/12/2026): Migrar Plano. Na troca entre planos pagos, os dias que sobraram do plano
-- atual viram dias do novo, na proporção do preço mensal. Ninguém paga duas vezes pelo mesmo período.
create or replace function public.liberar_plano(p_pedido uuid, p_chave text) returns date language plpgsql security definer set search_path = public as $$
declare p pagamentos; a assinaturas; hoje date := (now() at time zone 'America/Sao_Paulo')::date; base date; novo date;
begin
  select * into p from pagamentos where id = p_pedido for update;
  if p.id is null then raise exception 'Pedido não encontrado.'; end if;
  if exists (select 1 from pagamentos_confirmados where chave = p_chave) then return (select ate from pagamentos_confirmados where chave = p_chave); end if;
  select * into a from assinaturas where perfil_id = p.perfil_id for update;
  -- Plano sem prazo (dado pela administração) não é alterado.
  if a.perfil_id is not null and a.ate is null then novo := null;
  else
    base := hoje;
    if a.ate >= hoje then
      if a.plano = p.plano then base := a.ate;
      elsif a.definida_por is null then -- só o que foi pago vira crédito
        base := hoje + floor((a.ate - hoje) * (case a.plano when 'premium' then 19.70 else 9.70 end) / (case p.plano when 'premium' then 19.70 else 9.70 end))::int;
      end if;
    end if;
    novo := (base + case p.periodo when 'mes' then interval '1 month' when 'tri' then interval '3 months' else interval '1 year' end)::date;
    insert into assinaturas (perfil_id, plano, ate) values (p.perfil_id, p.plano, novo)
      on conflict (perfil_id) do update set plano = excluded.plano, ate = excluded.ate, definida_por = null;
  end if;
  insert into pagamentos_confirmados (chave, pedido_id, ate) values (p_chave, p.id, novo);
  return novo;
end $$;
revoke execute on function public.liberar_plano(uuid, text) from public, anon, authenticated;
grant execute on function public.liberar_plano(uuid, text) to service_role;
-- Histórico para "Meu plano": só o que foi pago, da própria pessoa
create or replace function public.meus_pagamentos() returns table (em timestamptz, plano text, periodo text, meio text, valor numeric, ate date)
language sql stable security definer set search_path = public as $$
  select c.em, p.plano, p.periodo, p.meio, p.valor, c.ate from pagamentos p join pagamentos_confirmados c on c.pedido_id = p.id
  where p.perfil_id = auth.uid() order by c.em desc limit 24
$$;
revoke execute on function public.meus_pagamentos() from public, anon;
grant execute on function public.meus_pagamentos() to authenticated;
select 'ok' as resultado;
