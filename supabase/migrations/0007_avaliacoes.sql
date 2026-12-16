-- DUCAI 0007: avaliações do trimestre (até 5: tipo, nome, pontos, data prevista)
alter table public.planos_trimestrais add column if not exists avaliacoes jsonb not null default '[]';
