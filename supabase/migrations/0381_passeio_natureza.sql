-- DUCAI 0381: Passeio Capixaba ganha as trilhas dos Patrimônios Naturais (tri = 2) e das Praias (tri = 3). Não apaga nada.
alter table public.feira_sessoes drop constraint if exists feira_sessoes_tri_check;
alter table public.feira_sessoes add constraint feira_sessoes_tri_check check (tri between 1 and case jogo when 'brasil' then 6 when 'tipos' then 5 when 'roteiro' then 4 when 'passeio' then 3 else 3 end);

-- As trilhas naturais são de Ciências e Geografia e a Cultural de Arte e História: esses professores veem as sessões do passeio.
create or replace function public.feira_pode_jogo(p_turma uuid, p_autor uuid, p_jogo text) returns boolean language sql stable security definer set search_path = public as $$
  select p_autor = auth.uid()
    or exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null and eh_pedagogo_da(t.escola_id))
    or exists (select 1 from vinculos v join componentes c on c.id = v.componente_id where v.turma_id = p_turma and v.professor_id = auth.uid()
      and case when p_jogo = 'passeio' then c.codigo in ('AR', 'HI', 'CI', 'GE')
        else c.codigo = case when p_jogo = 'jornal' then 'LP' when p_jogo = 'maquina' then 'HI' when p_jogo = 'laboratorio' then 'CI' when p_jogo in ('museu', 'brasil', 'roteiro', 'tipos') then 'AR' else 'MA' end end)
$$;
