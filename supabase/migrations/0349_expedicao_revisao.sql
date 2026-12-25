-- DUCAI 0349 (pedido do usuário, 25/12/2026): Expedição, 3 jogos de revisão. Vale o primeiro resultado de cada jogo na sessão.
create or replace function public.expedicao_extra(p_token uuid, p_chave text, p_valor jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_chave not in ('caca', 'cidade', 'rev1', 'rev2', 'rev3') or pg_column_size(p_valor) > 6000 then raise exception 'Dados inválidos.'; end if;
  update expedicao_participantes p set extras = p.extras || jsonb_build_object(p_chave, p_valor), visto_em = now()
    from expedicao_sessoes s where p.token = p_token and s.id = p.sessao_id and s.situacao = 'ativa' and s.expira_em > now()
      and not (p_chave like 'rev%' and p.extras ? p_chave);
end $$;
