-- Bloco de nivelamento no plano semanal (pedido do usuário, 19/12/2026): habilidades não trabalhadas (atrasadas)
-- ou já trabalhadas que os alunos precisam rever. Contam como trabalhadas no relatório. Aditiva.
alter table public.planos_semanais add column if not exists nivelamento text[] not null default '{}';
