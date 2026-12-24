-- DUCAI 0301 (aprovado pelo usuário em 24/12/2026).
-- 1) Os avisos da escola contam só turmas da rede: as da Conta Pessoal (com dono) ficam de fora.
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
     where c.fundamental and t.escola_id = p_escola and t.ano_letivo = p_ano and t.dono_id is null
       and not exists (select 1 from vinculos v where v.turma_id = t.id and v.componente_id = c.id)
    union all
    select 'Turmas sem aluno cadastrado', count(*)::int, '/turmas' from turmas t
     where t.escola_id = p_escola and t.ano_letivo = p_ano and t.dono_id is null and not exists (select 1 from alunos a where a.turma_id = t.id and a.ativo)
    union all
    select 'Turmas sem professor vinculado', count(*)::int, '/turmas' from turmas t
     where t.escola_id = p_escola and t.ano_letivo = p_ano and t.dono_id is null and not exists (select 1 from vinculos v where v.turma_id = t.id)
    union all
    select 'Alunos sem data de nascimento (painel de distorção idade-série)', count(*)::int, '/alunos' from alunos a join turmas t on t.id = a.turma_id
     left join estudantes es on es.id = a.estudante_id
     where t.escola_id = p_escola and t.ano_letivo = p_ano and t.dono_id is null and a.ativo and coalesce(es.data_nascimento, a.nascimento) is null
    union all
    select 'Alunos com o mesmo nome em duas turmas', count(*)::int, '/alunos' from (
      select upper(a.nome) from alunos a join turmas t on t.id = a.turma_id
       where t.escola_id = p_escola and t.ano_letivo = p_ano and t.dono_id is null and a.ativo group by 1 having count(*) > 1) d
    union all
    select 'Alunos com laudo e sem PEI no ano', count(*)::int, '/educacao-especial' from alunos_laudos l join alunos a on a.id = l.aluno_id join turmas t on t.id = a.turma_id
     where t.escola_id = p_escola and t.ano_letivo = p_ano and t.dono_id is null and a.ativo and not exists (select 1 from alunos_pei p where p.aluno_id = a.id and p.ano_letivo = p_ano)
    union all
    select 'Conselhos de classe não registrados (trimestre encerrado)', count(*)::int, '/conselho' from turmas t
      join trimestres tr on tr.rede_id = rede_da_turma(t.id) and tr.ano_letivo = p_ano and tr.fim < (now() at time zone 'America/Sao_Paulo')::date
     where t.escola_id = p_escola and t.ano_letivo = p_ano and t.dono_id is null
       and not exists (select 1 from conselhos_classe c where c.turma_id = t.id and c.ano_letivo = p_ano and c.etapa = tr.numero)
  ) x where cuida_escola(p_escola) and x.q > 0
$$;
grant execute on function public.inconsistencias(uuid, int) to authenticated;

-- 2) Só a secretaria escolar (ou o admin / gestão) muda a escola de uma ficha de professor.
create or replace function public.trava_escola_ficha() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.escola_id is not null and new.escola_id is distinct from old.escola_id
     and auth.uid() is not null
     and not (eh_admin() or tem_nivel(old.escola_id, array['secretaria','gestao'])) then
    raise exception 'Só a secretaria escolar troca a escola da ficha.';
  end if;
  return new;
end $$;
drop trigger if exists trava_escola_ficha on public.fichas_professores;
create trigger trava_escola_ficha before update on public.fichas_professores for each row execute function public.trava_escola_ficha();
revoke execute on function public.trava_escola_ficha() from public, anon;

-- 3) O Painel da rede também conta só alunos das turmas da rede.
create or replace function public.painel_rede(p_rede uuid, p_ano int) returns table (escola_id uuid, escola text, alunos int, com_nascimento int, distorcao int, nota_baixa int, faltosos int)
language sql stable security definer set search_path = public as $$
  with esc as (select e.id, e.nome from escolas e where e.rede_id = p_rede and (eh_admin() or eh_semed(p_rede) or cuida_escola(e.id))),
  al as (
    select t.escola_id, a.id, coalesce(es.data_nascimento, a.nascimento) nasc, substring(coalesce(t.serie, t.nome) from '^\s*(\d+)')::int serie,
      case when coalesce(t.serie, t.nome) ~* 'etapa|eja' then 'eja' when coalesce(t.serie, t.nome) ~* 's[ée]rie' then 'medio' else 'fund' end tipo_serie
      from alunos a join turmas t on t.id = a.turma_id left join estudantes es on es.id = a.estudante_id
     where a.ativo and t.dono_id is null and t.ano_letivo = p_ano and t.escola_id in (select id from esc)
  ),
  nt as (
    select distinct l.aluno_id from notas_avaliacoes av join notas_lancamentos l on l.avaliacao_id = av.id
      left join notas_paralela pa on pa.avaliacao_id = av.id and pa.aluno_id = l.aluno_id and not av.sem_paralela
     where av.ano_letivo = p_ano and av.turma_id in (select t.id from turmas t where t.dono_id is null and t.escola_id in (select id from esc))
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
         (select count(*) from al where al.escola_id = e.id and nasc is not null and serie between 1 and case tipo_serie when 'medio' then 3 when 'fund' then 9 else 0 end
            and date_part('year', age(make_date(p_ano, 3, 31), nasc)) >= serie + case tipo_serie when 'medio' then 14 else 5 end + 2)::int,
         (select count(*) from al where al.escola_id = e.id and al.id in (select aluno_id from nt))::int,
         (select count(*) from al join fr on fr.id = al.id where al.escola_id = e.id and fr.aulas > 0 and (fr.aulas - fr.faltas)::numeric / fr.aulas < 0.75)::int
    from esc e order by e.nome
$$;
