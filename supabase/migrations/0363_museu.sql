-- DUCAI 0363 (pedido do usuário, 25/12/2026): Museu Virtual, atividade de Arte do 6º ao 9º ano.
-- Usa as mesmas tabelas e a mesma entrada por código da Feira (0355 a 0357). Não apaga nada.
alter table public.feira_sessoes drop constraint if exists feira_sessoes_jogo_check;
alter table public.feira_sessoes add constraint feira_sessoes_jogo_check check (jogo in ('feira', 'jornal', 'maquina', 'laboratorio', 'museu'));
create or replace function public.feira_pode_jogo(p_turma uuid, p_autor uuid, p_jogo text) returns boolean language sql stable security definer set search_path = public as $$
  select p_autor = auth.uid()
    or exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null and eh_pedagogo_da(t.escola_id))
    or exists (select 1 from vinculos v join componentes c on c.id = v.componente_id where v.turma_id = p_turma and v.professor_id = auth.uid()
      and c.codigo = case p_jogo when 'jornal' then 'LP' when 'maquina' then 'HI' when 'laboratorio' then 'CI' when 'museu' then 'AR' else 'MA' end)
$$;
