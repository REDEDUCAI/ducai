-- DUCAI 0180 (pedido do usuário, 22/12/2026): Educação para as Relações Étnico-Raciais (ERER) nos planos trimestral e semanal.
-- Lista de propostas incluídas pelo professor: [{id, tema, habilidades[], atividade, material, avaliacao, fonte}]. Opcional: não trava o envio.
-- Aditiva: seguem valendo as regras de acesso (RLS) que os planos já têm.
alter table public.planos_trimestrais add column if not exists erer jsonb not null default '[]'::jsonb;
alter table public.planos_semanais add column if not exists erer jsonb not null default '[]'::jsonb;
-- Fichas completas só no Premium da Conta Pessoal; incluir ERER no plano é livre em todos. Limites seguem desligados até a cobrança.
insert into public.planos_limites (recurso, nome, gratis, pago, premium) values ('erer_fichas', 'Fichas completas de ERER', 0, 0, null) on conflict do nothing;
