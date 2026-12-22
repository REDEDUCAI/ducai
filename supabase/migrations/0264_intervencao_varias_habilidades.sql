-- Um único plano de intervenção para várias habilidades (pedido do usuário, 22/12/2026).
-- "habilidade" continua sendo a primeira; "habilidades" guarda todas. Vazio = só a primeira (registros antigos).
alter table public.intervencoes add column if not exists habilidades text[] not null default '{}';
