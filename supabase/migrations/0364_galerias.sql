-- DUCAI 0364 (pedido do usuário, 25/12/2026): Museu Brasileiro e Roteiro Cultural do ES, atividades de Arte.
-- Mesmas tabelas da Feira; o campo tri guarda o número da galeria. Não apaga nada.
alter table public.feira_sessoes drop constraint if exists feira_sessoes_jogo_check;
alter table public.feira_sessoes add constraint feira_sessoes_jogo_check check (jogo in ('feira', 'jornal', 'maquina', 'laboratorio', 'museu', 'brasil', 'roteiro'));
alter table public.feira_sessoes drop constraint if exists feira_sessoes_tri_check;
alter table public.feira_sessoes add constraint feira_sessoes_tri_check check (tri between 1 and case jogo when 'brasil' then 6 when 'roteiro' then 4 else 3 end);
create or replace function public.feira_pode_jogo(p_turma uuid, p_autor uuid, p_jogo text) returns boolean language sql stable security definer set search_path = public as $$
  select p_autor = auth.uid()
    or exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null and eh_pedagogo_da(t.escola_id))
    or exists (select 1 from vinculos v join componentes c on c.id = v.componente_id where v.turma_id = p_turma and v.professor_id = auth.uid()
      and c.codigo = case p_jogo when 'jornal' then 'LP' when 'maquina' then 'HI' when 'laboratorio' then 'CI' when 'museu' then 'AR' when 'brasil' then 'AR' when 'roteiro' then 'AR' else 'MA' end)
$$;
