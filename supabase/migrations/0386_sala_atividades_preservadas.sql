-- DUCAI 0386 (aprovado pelo usuário, 26/12/2026): atividade da DUCAI Sala não some quando a conta do autor é excluída
-- (regra: nada que um profissional criou some da rede). O registro fica sem autor.
alter table public.sala_atividades drop constraint if exists sala_atividades_check;
alter table public.sala_atividades drop constraint if exists sala_atividades_autor_id_fkey;
alter table public.sala_atividades add constraint sala_atividades_autor_id_fkey foreign key (autor_id) references public.perfis(id) on delete set null;
