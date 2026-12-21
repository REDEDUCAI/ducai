-- Paralela ligada à avaliação principal (monitoramento da aplicação) e sugestão de novo método (opcional)
alter table public.provas add column if not exists principal_id uuid references public.provas(id) on delete set null;
alter table public.provas add column if not exists novo_metodo text;
-- "Não fez" nas recuperações (trimestral, final e NOA): nota 0 com a marca
alter table public.notas_recuperacao add column if not exists nao_fez boolean not null default false;
alter table public.notas_recuperacao_final add column if not exists nao_fez boolean not null default false;
alter table public.notas_noa add column if not exists nao_fez boolean not null default false;
