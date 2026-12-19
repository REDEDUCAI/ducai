-- Observação por aula no diário (Diário › Conteúdos). Aditiva.
alter table public.diario_aulas add column if not exists observacao text;
