-- Tipo NOA: avaliação após o conselho de classe final, para quem ficou abaixo de 60 pontos no ano em até duas disciplinas (definição do usuário, rede de Guarapari)
alter table public.provas drop constraint if exists provas_tipo_check;
alter table public.provas add constraint provas_tipo_check check (tipo in ('avaliacao', 'diagnostica', 'monitoramento', 'paralela', 'final', 'noa'));
