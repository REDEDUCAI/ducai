-- Cabeçalho oficial das avaliações (modelo da rede de Guarapari): tipos Paralela e Final; logo horizontal da prefeitura
alter table public.provas drop constraint if exists provas_tipo_check;
alter table public.provas add constraint provas_tipo_check check (tipo in ('avaliacao', 'diagnostica', 'monitoramento', 'paralela', 'final'));
alter table public.redes add column if not exists logo_cabecalho text;
update public.redes set logo_cabecalho = '/redes/guarapari-cabecalho.png' where logo = '/redes/guarapari.png' and logo_cabecalho is null;
