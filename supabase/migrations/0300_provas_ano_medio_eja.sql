-- DUCAI 0300 (teste da Conta Pessoal, 23/12/2026): provas do Ensino Médio noturno e da EJA não podiam ser gravadas.
-- A trava antiga aceitava só os níveis 1 a 12; questões e DUCAI Sala já aceitam de 1 a 38 (0100).
alter table public.provas drop constraint if exists provas_ano_check;
alter table public.provas add constraint provas_ano_check check (ano between 1 and 38);
