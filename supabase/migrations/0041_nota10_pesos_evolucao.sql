-- Nota 10: pesos 60% aprendizagem / 40% comportamento (decisão do usuário, 17/12/2026)
-- e Índice de Evolução da turma: média, entre os alunos que fizeram as duas, de (% na última prova do trimestre − % na diagnóstica)
create or replace function public.nota10(p_escola uuid, p_ano int, p_tri int) returns json language sql stable security definer set search_path = public as $$
with tri as (
  select t.inicio, t.fim from trimestres t join escolas e on e.id = p_escola
  where t.ano_letivo = p_ano and t.numero = p_tri and t.rede_id = e.rede_id limit 1),
tu as (
  select t.id, t.nome from turmas t where t.escola_id = p_escola and t.dono_id is null and public.atua_na_turma(t.id)),
pv as (
  select p.* from provas p, tri where p.turma_id in (select id from tu) and coalesce(p.data, p.criado_em::date) between tri.inicio and tri.fim),
res as (
  select pa.aluno_id, p.turma_id, p.tipo, p.id prova_id, p.valor,
         pa.acertos::numeric / nullif(array_length(p.questoes, 1), 0) fracao
  from provas_alunos pa join pv p on p.id = pa.prova_id where pa.acertos is not null),
ult as (
  select distinct on (turma_id) turma_id, id prova_id from pv
  where tipo <> 'diagnostica' and exists (select 1 from res where res.prova_id = pv.id)
  order by turma_id, coalesce(data, criado_em::date) desc, criado_em desc),
cond as (
  select r.* from registros_conduta r, tri where r.turma_id in (select id from tu) and r.data between tri.inicio and tri.fim),
al as (
  select a.id, a.nome, a.numero, a.turma_id,
    (select round(100 * sum(fracao * valor) / nullif(sum(valor), 0), 1) from res where res.aluno_id = a.id) aprendizagem,
    (select coalesce(sum(pontos), 0) from cond where cond.aluno_id = a.id and pontos > 0) positivos,
    (select coalesce(sum(pontos), 0) from cond where cond.aluno_id = a.id and pontos < 0) perdas,
    (select max(data) from cond where cond.aluno_id = a.id and pontos < 0) ultimo_neg,
    (select round(100 * avg(fracao), 1) from res where res.aluno_id = a.id and tipo = 'diagnostica') diagnostica,
    (select round(100 * avg(fracao), 1) from res join ult using (prova_id) where res.aluno_id = a.id) ultima
  from alunos a where a.ativo and a.turma_id in (select id from tu)),
al2 as (
  select al.*, case when ultimo_neg is not null and ultimo_neg <= least(current_date, (select fim from tri)) - 30 then round(-perdas * 0.5) else 0 end recuperado from al),
al3 as (
  select al2.*, greatest(0, least(100, 80 + positivos + perdas + recuperado)) comportamento,
    case when diagnostica is not null and ultima is not null then ultima - diagnostica end evolucao from al2),
al4 as (
  select al3.*, case when aprendizagem is null then null else round(0.6 * aprendizagem + 0.4 * comportamento, 1) end nota from al3),
tm as (
  select tu.id, tu.nome,
    (select count(*) from al4 where turma_id = tu.id) alunos,
    (select round(avg(aprendizagem), 1) from al4 where turma_id = tu.id) aprendizagem,
    (select coalesce(sum(pontos), 0) from cond where turma_id = tu.id and (aluno_id is null or tipo = 'ocorrencia')) saldo,
    (select round(avg(diagnostica), 1) from al4 where turma_id = tu.id) diagnostica,
    (select round(avg(ultima), 1) from al4 where turma_id = tu.id) ultima,
    (select round(avg(evolucao), 1) from al4 where turma_id = tu.id) evolucao,
    (select count(*) from al4 where turma_id = tu.id and evolucao is not null) comparados,
    (select round(100.0 * count(*) filter (where evolucao > 0) / nullif(count(*) filter (where evolucao is not null), 0)) from al4 where turma_id = tu.id) melhoraram
  from tu)
select json_build_object(
  'trimestre', (select row_to_json(tri) from tri),
  'alunos', coalesce((select json_agg(al4 order by nota desc nulls last) from al4), '[]'),
  'turmas', coalesce((select json_agg(x order by x.nota desc nulls last) from (
     select tm.*, greatest(0, least(100, 80 + saldo)) comportamento,
       case when aprendizagem is null then null else round(0.6 * aprendizagem + 0.4 * greatest(0, least(100, 80 + saldo)), 1) end nota from tm) x), '[]'))
$$;
select 'ok' resultado;
