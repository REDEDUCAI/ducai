-- DUCAI 0095 (autorizado pelo usuário, 22/12/2026): Programa Nota 10 nas turmas próprias (uso autônomo).
-- O cálculo sai de nota10() para _nota10_calcular(), sem mudar a regra, e passa a servir à rede e ao professor autônomo.
create or replace function public._nota10_calcular(p_turmas uuid[], p_inicios date[], p_fins date[]) returns json
language sql stable security definer set search_path = public as $$
with tu as (
  select t.id, t.nome, p.inicio, p.fim from turmas t join (select unnest(p_turmas) id, unnest(p_inicios) inicio, unnest(p_fins) fim) p on p.id = t.id),
pv as (
  select p.* from provas p join tu on tu.id = p.turma_id where coalesce(p.data, p.criado_em::date) between tu.inicio and tu.fim),
res as (
  select pa.aluno_id, p.turma_id, p.tipo, p.id prova_id, p.valor,
         pa.acertos::numeric / nullif(array_length(p.questoes, 1), 0) fracao
  from provas_alunos pa join pv p on p.id = pa.prova_id where pa.acertos is not null),
ult as (
  select distinct on (turma_id) turma_id, id prova_id from pv
  where tipo <> 'diagnostica' and exists (select 1 from res where res.prova_id = pv.id)
  order by turma_id, coalesce(data, criado_em::date) desc, criado_em desc),
cond as (
  select r.* from registros_conduta r join tu on tu.id = r.turma_id where r.data between tu.inicio and tu.fim),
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
  select al.*, case when ultimo_neg is not null and ultimo_neg <= least(current_date, (select fim from tu where tu.id = al.turma_id)) - 30 then round(-perdas * 0.5) else 0 end recuperado from al),
al3 as (
  select al2.*, greatest(0, least(100, 80 + positivos + perdas + recuperado)) comportamento,
    case when diagnostica is not null and ultima is not null then ultima - diagnostica end evolucao from al2),
al4 as (
  select al3.*, case when aprendizagem is null then null else round(0.6 * aprendizagem + 0.4 * comportamento, 1) end nota from al3),
tm as (
  select tu.id, tu.nome,
    (select count(*) from al4 where turma_id = tu.id) alunos,
    (select round(avg(aprendizagem), 1) from al4 where turma_id = tu.id) aprendizagem,
    (select coalesce(sum(pontos), 0) from cond where turma_id = tu.id and (aluno_id is null or tipo in ('ocorrencia', 'discriminacao'))) saldo,
    (select round(avg(diagnostica), 1) from al4 where turma_id = tu.id) diagnostica,
    (select round(avg(ultima), 1) from al4 where turma_id = tu.id) ultima,
    (select round(avg(evolucao), 1) from al4 where turma_id = tu.id) evolucao,
    (select count(*) from al4 where turma_id = tu.id and evolucao is not null) comparados,
    (select round(100.0 * count(*) filter (where evolucao > 0) / nullif(count(*) filter (where evolucao is not null), 0)) from al4 where turma_id = tu.id) melhoraram
  from tu)
select json_build_object(
  'alunos', coalesce((select json_agg(al4 order by nota desc nulls last) from al4), '[]'),
  'turmas', coalesce((select json_agg(x order by x.nota desc nulls last) from (
     select tm.*, greatest(0, least(100, 80 + saldo)) comportamento,
       case when aprendizagem is null then null else round(0.6 * aprendizagem + 0.4 * greatest(0, least(100, 80 + saldo)), 1) end nota from tm) x), '[]'))
$$;
revoke execute on function public._nota10_calcular(uuid[], date[], date[]) from public, anon, authenticated;

-- Rede: mesma assinatura, mesmas turmas e mesmo resultado de antes
create or replace function public.nota10(p_escola uuid, p_ano int, p_tri int) returns json
language sql stable security definer set search_path = public as $$
with tri as (
  select t.inicio, t.fim from trimestres t join escolas e on e.id = p_escola
  where t.ano_letivo = p_ano and t.numero = p_tri and t.rede_id = e.rede_id limit 1),
r as (
  select _nota10_calcular(array_agg(t.id), array_agg((select inicio from tri)), array_agg((select fim from tri))) j
  from turmas t where t.escola_id = p_escola and t.dono_id is null and t.ano_letivo = p_ano and (public.atua_na_turma(t.id) or current_setting('ducai.publico', true) = '1'))
select json_build_object('trimestre', (select row_to_json(tri) from tri), 'alunos', j->'alunos', 'turmas', j->'turmas') from r
$$;

-- Uso autônomo: só as turmas do próprio professor. Trimestre 0 = ano todo.
-- As datas vêm do calendário da rede da escola de cada turma; escola sem calendário só tem a visão do ano todo.
create or replace function public.nota10_minhas(p_ano int, p_tri int, p_escola uuid default null) returns json
language sql stable security definer set search_path = public as $$
with m as (
  select t.id, case when p_tri = 0 then make_date(p_ano, 1, 1) else tr.inicio end inicio, case when p_tri = 0 then make_date(p_ano, 12, 31) else tr.fim end fim
  from turmas t join escolas e on e.id = t.escola_id
  left join trimestres tr on tr.rede_id = e.rede_id and tr.ano_letivo = p_ano and tr.numero = p_tri
  where t.dono_id = auth.uid() and not t.arquivada and t.ano_letivo = p_ano and (p_escola is null or t.escola_id = p_escola)),
r as (select _nota10_calcular(array_agg(id), array_agg(inicio), array_agg(fim)) j, count(*) filter (where inicio is null) sem from m)
select json_build_object('sem_calendario', sem, 'alunos', j->'alunos', 'turmas', j->'turmas') from r
$$;
revoke execute on function public.nota10_minhas(int, int, uuid) from public, anon;
grant execute on function public.nota10_minhas(int, int, uuid) to authenticated;

-- Em turma própria não há orientação escolar na DUCAI: o registro não pode dizer que o caso foi encaminhado
create or replace function public.encaminhar_discriminacao() returns trigger language plpgsql as $$
begin
  if new.tipo = 'discriminacao' and new.encaminhado_em is null and not exists (select 1 from public.turmas where id = new.turma_id and dono_id is not null) then
    new.encaminhado_em := now();
    new.encaminhado_por := new.registrado_por;
    new.encaminhamento := coalesce(nullif(trim(new.encaminhamento), ''), 'Encaminhado à orientação escolar no momento do registro.');
  end if;
  return new;
end $$;
select 'ok' as resultado;
