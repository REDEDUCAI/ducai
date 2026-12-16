-- Habilidades marcadas pelo professor como prioritárias no plano trimestral
alter table public.planos_trimestrais add column if not exists prioritarias text[] not null default '{}';
