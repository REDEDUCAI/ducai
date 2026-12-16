-- Calendário (trimestres) configurado por rede
alter table public.trimestres add column if not exists rede_id uuid references public.redes(id);
update public.trimestres set rede_id = (select id from public.redes where municipio = 'Guarapari' order by criado_em limit 1) where rede_id is null;
alter table public.trimestres drop constraint if exists trimestres_pkey;
alter table public.trimestres add column if not exists id uuid not null default gen_random_uuid();
alter table public.trimestres add primary key (id);
create unique index if not exists trimestres_rede_ano_numero on public.trimestres (rede_id, ano_letivo, numero);
grant select, insert, update, delete on public.trimestres to authenticated;
