-- DUCAI 0087 (pedido do usuário, 21/12/2026): o painel da rede (e o painel da escola) passa a considerar a avaliação
-- paralela na contagem de alunos com nota baixa: em cada avaliação vale a maior nota entre a principal e a paralela,
-- como em Notas, boletim e alertas (0078). Só muda o cálculo; nenhum dado é alterado.
create or replace function public.painel_rede(p_rede uuid, p_ano int) returns table (escola_id uuid, escola text, alunos int, com_nascimento int, distorcao int, nota_baixa int, faltosos int)
language sql stable security definer set search_path = public as $$
  with esc as (select e.id, e.nome from escolas e where e.rede_id = p_rede and (eh_admin() or eh_semed(p_rede) or cuida_escola(e.id))),
  al as (
    select t.escola_id, a.id, coalesce(es.data_nascimento, a.nascimento) nasc, substring(coalesce(t.serie, t.nome) from '^\s*(\d+)')::int serie
      from alunos a join turmas t on t.id = a.turma_id left join estudantes es on es.id = a.estudante_id
     where a.ativo and t.ano_letivo = p_ano and t.escola_id in (select id from esc)
  ),
  nt as (
    select distinct l.aluno_id from notas_avaliacoes av join notas_lancamentos l on l.avaliacao_id = av.id
      left join notas_paralela pa on pa.avaliacao_id = av.id and pa.aluno_id = l.aluno_id and not av.sem_paralela
     where av.ano_letivo = p_ano and av.turma_id in (select t.id from turmas t where t.escola_id in (select id from esc))
     group by l.aluno_id, av.turma_id, av.componente_id, av.trimestre
    having count(*) = (select count(*) from notas_avaliacoes x where x.turma_id = av.turma_id and x.componente_id = av.componente_id and x.ano_letivo = p_ano and x.trimestre = av.trimestre)
       and greatest(sum(greatest(l.nota, coalesce(pa.nota, 0))), coalesce((select r.nota from notas_recuperacao r where r.turma_id = av.turma_id and r.componente_id = av.componente_id and r.ano_letivo = p_ano and r.trimestre = av.trimestre and r.aluno_id = l.aluno_id), 0))
           < pontos_trimestre(av.trimestre, av.turma_id) * 0.6
  ),
  fr as (
    select a.id, sum(d.aulas) aulas, coalesce(sum(f.faltas), 0) faltas
      from al a join alunos x on x.id = a.id join diario_aulas d on d.turma_id = x.turma_id
      left join diario_faltas f on f.aula_id = d.id and f.aluno_id = a.id
     group by a.id
  )
  select e.id, e.nome,
         (select count(*) from al where al.escola_id = e.id)::int,
         (select count(*) from al where al.escola_id = e.id and nasc is not null)::int,
         (select count(*) from al where al.escola_id = e.id and nasc is not null and serie between 1 and 9
            and date_part('year', age(make_date(p_ano, 3, 31), nasc)) >= serie + 5 + 2)::int,
         (select count(*) from al where al.escola_id = e.id and al.id in (select aluno_id from nt))::int,
         (select count(*) from al join fr on fr.id = al.id where al.escola_id = e.id and fr.aulas > 0 and (fr.aulas - fr.faltas)::numeric / fr.aulas < 0.75)::int
    from esc e order by e.nome
$$;
grant execute on function public.painel_rede(uuid, int) to authenticated;
