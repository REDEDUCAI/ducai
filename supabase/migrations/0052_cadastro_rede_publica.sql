-- DUCAI 0052 (pedido do usuário, 17/12/2026): cadastro escolhe Estado › Cidade › Rede › Escola; nome da rede visível na tela de cadastro.
drop policy if exists redes_ler_cadastro on public.redes;
create policy redes_ler_cadastro on public.redes for select to anon using (true);
