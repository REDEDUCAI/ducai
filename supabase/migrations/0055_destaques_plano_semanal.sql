-- DUCAI 0055 (pedido do usuário, 18/12/2026): destaques do plano semanal (conteúdo novo, revisão, avaliação, trabalho,
-- atividade avaliativa, recuperação paralela; com data quando é evento), usados na Agenda da turma.
alter table public.planos_semanais add column if not exists destaques jsonb not null default '[]'::jsonb;
