-- DUCAI 0338 (pedido do usuário, 25/12/2026): cada Tester recebe 15 Passes; a meta continua em 10 ativações.
alter table public.programas alter column passes set default 15;
update public.programas set passes = 15, meta = 10 where codigo = 'tester';
