-- Aprovado pelo usuário em 17/12/2026:
-- 1) pontos positivos para a turma por ações de conscientização (Lei 10.639/2003): +5 por ação registrada, com descrição obrigatória
-- 2) encaminhamento pedagógico obrigatório à orientação escolar após cada caso de discriminação
alter table public.registros_conduta add column if not exists encaminhamento text;
alter table public.registros_conduta add column if not exists encaminhado_em timestamptz;
alter table public.registros_conduta add column if not exists encaminhado_por uuid references public.perfis(id);

alter table public.registros_conduta drop constraint if exists registros_conduta_check;
alter table public.registros_conduta drop constraint if exists registros_conduta_tipo_check;
alter table public.registros_conduta add constraint registros_conduta_tipo_check check (tipo in ('positivo', 'negativo', 'ocorrencia', 'discriminacao', 'conscientizacao'));
alter table public.registros_conduta add constraint registros_conduta_check check (
  (tipo = 'positivo' and pontos between 1 and 3 and gravidade is null and categoria is null)
  or (tipo = 'negativo' and pontos between -3 and -1 and gravidade is null and categoria is null)
  or (tipo = 'ocorrencia' and aluno_id is not null and categoria is null and ((gravidade = 'leve' and pontos = -2) or (gravidade = 'grave' and pontos = -5) or (gravidade = 'gravissima' and pontos = -10)))
  or (tipo = 'discriminacao' and aluno_id is not null and categoria is not null and gravidade is null and pontos = -15)
  or (tipo = 'conscientizacao' and aluno_id is null and gravidade is null and categoria is null and pontos = 5 and length(trim(coalesce(descricao, ''))) >= 10));

drop policy if exists conduta_ler on public.registros_conduta;
create policy conduta_ler on public.registros_conduta for select to authenticated using (registrado_por = auth.uid() or public.gere_turma(turma_id) or (tipo in ('positivo', 'negativo', 'conscientizacao') and public.atua_na_turma(turma_id)));

-- Monitoramento: inclui encaminhamentos e ações de conscientização
create or replace function public.monitor_discriminacao(p_escola uuid, p_ano int) returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not (eh_admin() or eh_pedagogo_da(p_escola)) then raise exception 'Acesso restrito ao pedagogo e à direção.'; end if;
  return (with r as (
      select r.tipo, r.categoria, r.data, r.encaminhado_em, t.nome turma, (select numero from trimestres x join escolas e on e.id = p_escola where x.rede_id = e.rede_id and x.ano_letivo = p_ano and r.data between x.inicio and x.fim) tri
      from registros_conduta r join turmas t on t.id = r.turma_id
      where t.escola_id = p_escola and r.tipo in ('discriminacao', 'conscientizacao') and extract(year from r.data) = p_ano),
    d as (select * from r where tipo = 'discriminacao'), c as (select * from r where tipo = 'conscientizacao')
    select json_build_object(
      'total', (select count(*) from d),
      'encaminhados', (select count(*) from d where encaminhado_em is not null),
      'por_tipo', (select json_object_agg(categoria, n) from (select categoria, count(*) n from d group by 1) x),
      'por_turma', (select json_object_agg(turma, n) from (select turma, count(*) n from d group by 1 order by 2 desc) x),
      'por_mes', (select json_object_agg(m, n) from (select to_char(data, 'MM') m, count(*) n from d group by 1 order by 1) x),
      'por_trimestre', (select json_object_agg(coalesce(tri, 0), n) from (select tri, count(*) n from d group by 1 order by 1) x),
      'acoes', (select count(*) from c),
      'acoes_por_turma', (select json_object_agg(turma, n) from (select turma, count(*) n from c group by 1 order by 2 desc) x)));
end $$;
grant execute on function public.monitor_discriminacao(uuid, int) to authenticated;
select 'ok' resultado;
