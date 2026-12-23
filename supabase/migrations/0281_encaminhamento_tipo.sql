-- Motivo pedagógico ou disciplinar (pedido do usuário, 23/12/2026): quem encaminha marca o tipo.
alter table public.encaminhamentos add column if not exists tipo text not null default 'pedagogico' check (tipo in ('pedagogico', 'disciplinar'));
