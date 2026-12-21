-- Novos avisos para a secretaria: turma sem orientador escolar e disciplina sem professor (pedido do usuário, 21/12/2026).
create or replace function public.inconsistencias(p_escola uuid, p_ano int) returns table (tipo text, quantidade int, onde text)
language sql stable security definer set search_path = public as $$
  select * from (
    select 'Turmas sem pedagogo supervisor (ninguém aprova os planos)' t, count(*)::int q, '/turmas' o from turmas t
     where t.escola_id = p_escola and t.ano_letivo = p_ano and t.dono_id is null and t.pedagogo_id is null
    union all
    select 'Turmas sem pedagogo orientador escolar', count(*)::int, '/turmas' from turmas t
     where t.escola_id = p_escola and t.ano_letivo = p_ano and t.dono_id is null and t.orientador_id is null
    union all
    select 'Disciplinas sem professor nas turmas', count(*)::int, '/turmas' from turmas t cross join componentes c
     where t.escola_id = p_escola and t.ano_letivo = p_ano and t.dono_id is null
       and not exists (select 1 from vinculos v where v.turma_id = t.id and v.componente_id = c.id)
    union all
    select 'Turmas sem aluno cadastrado', count(*)::int, '/turmas' from turmas t
     where t.escola_id = p_escola and t.ano_letivo = p_ano and not exists (select 1 from alunos a where a.turma_id = t.id and a.ativo)
    union all
    select 'Turmas sem professor vinculado', count(*)::int, '/turmas' from turmas t
     where t.escola_id = p_escola and t.ano_letivo = p_ano and not exists (select 1 from vinculos v where v.turma_id = t.id)
    union all
    select 'Alunos sem data de nascimento (painel de distorção idade-série)', count(*)::int, '/alunos' from alunos a join turmas t on t.id = a.turma_id
     left join estudantes es on es.id = a.estudante_id
     where t.escola_id = p_escola and t.ano_letivo = p_ano and a.ativo and coalesce(es.data_nascimento, a.nascimento) is null
    union all
    select 'Alunos com o mesmo nome em duas turmas', count(*)::int, '/alunos' from (
      select upper(a.nome) from alunos a join turmas t on t.id = a.turma_id
       where t.escola_id = p_escola and t.ano_letivo = p_ano and a.ativo group by 1 having count(*) > 1) d
    union all
    select 'Alunos com laudo e sem PEI no ano', count(*)::int, '/educacao-especial' from alunos_laudos l join alunos a on a.id = l.aluno_id join turmas t on t.id = a.turma_id
     where t.escola_id = p_escola and t.ano_letivo = p_ano and a.ativo and not exists (select 1 from alunos_pei p where p.aluno_id = a.id and p.ano_letivo = p_ano)
    union all
    select 'Conselhos de classe não registrados (trimestre encerrado)', count(*)::int, '/conselho' from turmas t
      join trimestres tr on tr.rede_id = rede_da_turma(t.id) and tr.ano_letivo = p_ano and tr.fim < (now() at time zone 'America/Sao_Paulo')::date
     where t.escola_id = p_escola and t.ano_letivo = p_ano
       and not exists (select 1 from conselhos_classe c where c.turma_id = t.id and c.ano_letivo = p_ano and c.etapa = tr.numero)
  ) x where cuida_escola(p_escola) and x.q > 0
$$;
grant execute on function public.inconsistencias(uuid, int) to authenticated;
