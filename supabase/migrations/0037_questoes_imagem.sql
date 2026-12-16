-- Questões com imagem (enunciado em figura), resolução e tipo de uso (pedagógico/comercial)
alter table public.questoes add column if not exists imagem text;
alter table public.questoes add column if not exists resolucao text;
alter table public.questoes add column if not exists fonte_link text;
alter table public.questoes add column if not exists uso text not null default 'pedagogico' check (uso in ('pedagogico', 'livre'));
