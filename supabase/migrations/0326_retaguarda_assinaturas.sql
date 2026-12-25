-- DUCAI 0326 (pedido do usuário, 25/12/2026): retaguarda, etapa 3 (Assinaturas). Só a administração. Aditiva.
create or replace function public.assinaturas_painel() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  return jsonb_build_object(
    'contas', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'email', p.email, 'plano', a.plano, 'ate', a.ate,
        'meio', (select g.meio from pagamentos g join pagamentos_confirmados c on c.pedido_id = g.id where g.perfil_id = p.id order by c.em desc limit 1)) order by a.ate nulls last, p.nome)
      from assinaturas a join perfis p on p.id = a.perfil_id), '[]'),
    'pagamentos', coalesce((select jsonb_agg(to_jsonb(x) order by x.em desc) from (
        select c.em, p.id, p.nome, p.email, g.plano, g.meio, g.valor, c.ate from pagamentos_confirmados c join pagamentos g on g.id = c.pedido_id join perfis p on p.id = g.perfil_id order by c.em desc limit 50) x), '[]'),
    'recebido_mes', coalesce((select sum(g.valor) from pagamentos_confirmados c join pagamentos g on g.id = c.pedido_id
        where date_trunc('month', c.em at time zone 'America/Sao_Paulo') = date_trunc('month', now() at time zone 'America/Sao_Paulo')), 0),
    'redes', coalesce((select jsonb_agg(jsonb_build_object('nome', r.nome,
        'escolas', (select count(*) from escolas e where e.rede_id = r.id and e.modo = 'institucional'),
        'contas', (select count(*) from perfis p join escolas e on e.id = p.escola_id where e.rede_id = r.id and p.papel <> 'pendente')) order by r.nome) from redes r), '[]'));
end $$;
revoke execute on function public.assinaturas_painel() from public, anon;
grant execute on function public.assinaturas_painel() to authenticated;
