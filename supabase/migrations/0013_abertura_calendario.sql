-- Abertura do trimestre: datas (conselho, recuperação, diagnóstica, PAEBES/SAEV/SAEB), tema integrador e habilidades prioritárias
alter table public.aberturas_trimestre add column if not exists calendario jsonb not null default '{}';
alter table public.aberturas_trimestre add column if not exists habilidades_prioritarias jsonb not null default '{}';
