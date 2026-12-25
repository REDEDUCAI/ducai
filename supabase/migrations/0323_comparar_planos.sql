-- DUCAI 0323 (pedido do usuário, 25/12/2026): a página pública de planos mostra a tabela comparativa,
-- lida da própria tabela de Planos e acessos (o que a administração mudar aparece na página).
grant select on public.planos_limites to anon;
drop policy if exists planos_limites_publico on public.planos_limites;
create policy planos_limites_publico on public.planos_limites for select to anon using (true);
select 'ok' as resultado;
