-- Programa Nota 10: provas pontuadas, registros de conduta (comportamento e ocorrências) e ranking por turma
alter table public.provas add column if not exists valor numeric not null default 10 check (valor > 0);

-- Vincular cópia leva também o valor da prova
create or replace function public.vincular_prova(p_modelo uuid, p_turmas uuid[]) returns int language plpgsql security definer set search_path = public as $$
declare m provas; t uuid; nova uuid; n int := 0; a record;
begin
  select * into m from provas where id = p_modelo;
  if not (m.criado_por = auth.uid() or eh_admin() or (m.turma_id is not null and pode_prova_turma(m.turma_id, m.componente_id))) then raise exception 'Sem acesso à prova.'; end if;
  if coalesce(array_length(m.questoes, 1), 0) = 0 then raise exception 'A prova não tem questões.'; end if;
  foreach t in array p_turmas loop
    if not pode_prova_turma(t, m.componente_id) then raise exception 'Você não tem acesso a uma das turmas escolhidas.'; end if;
    insert into provas (turma_id, componente_id, tipo, trimestre, titulo, data, habilidades, questoes, modelo_id, ano, escola_id, criado_por, valor)
      values (t, m.componente_id, m.tipo, m.trimestre, m.titulo, m.data, m.habilidades, m.questoes, m.id, m.ano, (select escola_id from turmas where id = t), auth.uid(), m.valor) returning id into nova;
    for a in select id from alunos where turma_id = t and ativo loop
      insert into provas_alunos (prova_id, aluno_id, ordem)
        select nova, a.id, array_agg(i order by random()) from generate_series(1, array_length(m.questoes, 1)) i;
    end loop;
    n := n + 1;
  end loop;
  return n;
end $$;

create table if not exists public.registros_conduta (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  aluno_id uuid references public.alunos(id) on delete cascade,
  tipo text not null check (tipo in ('positivo', 'negativo', 'ocorrencia')),
  gravidade text check (gravidade in ('leve', 'grave', 'gravissima')),
  pontos int not null,
  descricao text,
  data date not null default current_date,
  registrado_por uuid not null default auth.uid() references public.perfis(id),
  criado_em timestamptz not null default now(),
  ciente_por uuid references public.perfis(id), ciente_em timestamptz,
  check ((tipo = 'positivo' and pontos between 1 and 3 and gravidade is null)
      or (tipo = 'negativo' and pontos between -3 and -1 and gravidade is null)
      or (tipo = 'ocorrencia' and aluno_id is not null and ((gravidade = 'leve' and pontos = -2) or (gravidade = 'grave' and pontos = -5) or (gravidade = 'gravissima' and pontos = -10)))));
create index if not exists registros_conduta_turma on public.registros_conduta (turma_id, data);

create or replace function public.atua_na_turma(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select gere_turma(p_turma) or exists (select 1 from vinculos v where v.turma_id = p_turma and v.professor_id = auth.uid())
    or exists (select 1 from turmas where id = p_turma and dono_id = auth.uid())
$$;
grant execute on function public.atua_na_turma(uuid) to authenticated;

alter table public.registros_conduta enable row level security;
drop policy if exists conduta_ler on public.registros_conduta;
drop policy if exists conduta_criar on public.registros_conduta;
drop policy if exists conduta_editar on public.registros_conduta;
drop policy if exists conduta_apagar on public.registros_conduta;
-- Ocorrência: só quem registrou, o pedagogo e o admin. Comportamento: também os professores da turma.
create policy conduta_ler on public.registros_conduta for select to authenticated using (registrado_por = auth.uid() or public.gere_turma(turma_id) or (tipo <> 'ocorrencia' and public.atua_na_turma(turma_id)));
create policy conduta_criar on public.registros_conduta for insert to authenticated with check (registrado_por = auth.uid() and public.atua_na_turma(turma_id) and (aluno_id is null or exists (select 1 from alunos a where a.id = aluno_id and a.turma_id = registros_conduta.turma_id)));
create policy conduta_editar on public.registros_conduta for update to authenticated using (public.gere_turma(turma_id)) with check (public.gere_turma(turma_id));
create policy conduta_apagar on public.registros_conduta for delete to authenticated using (public.gere_turma(turma_id) or (registrado_por = auth.uid() and criado_em > now() - interval '24 hours'));
grant select, insert, update, delete on public.registros_conduta to authenticated;

-- Ranking do trimestre. Aprendizagem (70%): pontos das provas corrigidas / pontos possíveis.
-- Comportamento (30%): começa em 80, soma positivos e negativos, limitado a 0..100.
-- Recuperação: 30 dias sem registro negativo devolvem 50% dos pontos perdidos no trimestre.
create or replace function public.nota10(p_escola uuid, p_ano int, p_tri int) returns json language sql stable security definer set search_path = public as $$
with tri as (
  select t.inicio, t.fim from trimestres t join escolas e on e.id = p_escola
  where t.ano_letivo = p_ano and t.numero = p_tri and t.rede_id = e.rede_id limit 1),
tu as (
  select t.id, t.nome from turmas t where t.escola_id = p_escola and t.dono_id is null and public.atua_na_turma(t.id)),
pv as (
  select p.* from provas p, tri where p.turma_id in (select id from tu) and coalesce(p.data, p.criado_em::date) between tri.inicio and tri.fim),
res as (
  select pa.aluno_id, p.turma_id, p.tipo, p.id prova_id, coalesce(p.data, p.criado_em::date) dia, p.valor,
         pa.acertos::numeric / nullif(array_length(p.questoes, 1), 0) fracao
  from provas_alunos pa join pv p on p.id = pa.prova_id where pa.acertos is not null),
cond as (
  select r.*, tri.fim from registros_conduta r, tri where r.turma_id in (select id from tu) and r.data between tri.inicio and tri.fim),
al as (
  select a.id, a.nome, a.numero, a.turma_id,
    (select round(100 * sum(fracao * valor) / nullif(sum(valor), 0), 1) from res where res.aluno_id = a.id) aprendizagem,
    (select coalesce(sum(pontos), 0) from cond where cond.aluno_id = a.id and pontos > 0) positivos,
    (select coalesce(sum(pontos), 0) from cond where cond.aluno_id = a.id and pontos < 0) perdas,
    (select max(data) from cond where cond.aluno_id = a.id and pontos < 0) ultimo_neg
  from alunos a where a.ativo and a.turma_id in (select id from tu)),
al2 as (
  select al.*, case when ultimo_neg is not null and ultimo_neg <= least(current_date, (select fim from tri)) - 30 then round(-perdas * 0.5) else 0 end recuperado from al),
al3 as (
  select al2.*, greatest(0, least(100, 80 + positivos + perdas + recuperado)) comportamento from al2),
al4 as (
  select al3.*, case when aprendizagem is null then null else round(0.7 * aprendizagem + 0.3 * comportamento, 1) end nota from al3),
tm as (
  select tu.id, tu.nome,
    (select count(*) from al4 where turma_id = tu.id) alunos,
    (select round(avg(aprendizagem), 1) from al4 where turma_id = tu.id) aprendizagem,
    (select coalesce(sum(pontos), 0) from cond where turma_id = tu.id and (aluno_id is null or tipo = 'ocorrencia')) saldo,
    (select round(100 * avg(fracao), 1) from res where turma_id = tu.id and tipo = 'diagnostica') diagnostica,
    (select round(100 * avg(fracao), 1) from res where turma_id = tu.id and prova_id = (select id from pv where turma_id = tu.id and tipo <> 'diagnostica' and exists (select 1 from res r2 where r2.prova_id = pv.id) order by coalesce(data, criado_em::date) desc limit 1)) ultima
  from tu)
select json_build_object(
  'trimestre', (select row_to_json(tri) from tri),
  'alunos', coalesce((select json_agg(al4 order by nota desc nulls last) from al4), '[]'),
  'turmas', coalesce((select json_agg(x order by x.nota desc nulls last) from (
     select tm.*, greatest(0, least(100, 80 + saldo)) comportamento,
       case when aprendizagem is null then null else round(0.7 * aprendizagem + 0.3 * greatest(0, least(100, 80 + saldo)), 1) end nota from tm) x), '[]'))
$$;
grant execute on function public.nota10(uuid, int, int) to authenticated;
select 'ok' resultado;
