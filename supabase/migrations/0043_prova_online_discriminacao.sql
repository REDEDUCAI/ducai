-- Prova online (o aluno responde pelo código, sem login) e combate à discriminação no Nota 10
alter table public.provas add column if not exists online_aberta boolean not null default false;
alter table public.provas_alunos add column if not exists online_enviado_em timestamptz;

-- Abre a prova do aluno pelo código (só se o professor liberou e ainda não foi enviada). Não devolve o gabarito.
create or replace function public.prova_online_abrir(p_codigo text) returns json language plpgsql security definer set search_path = public as $$
declare pa provas_alunos; p provas;
begin
  select * into pa from provas_alunos where codigo = upper(trim(p_codigo));
  if pa.id is null then raise exception 'Código não encontrado. Confira com o professor.'; end if;
  select * into p from provas where id = pa.prova_id;
  if not p.online_aberta then raise exception 'Esta prova não está liberada para resposta online agora.'; end if;
  if pa.online_enviado_em is not null or pa.corrigido_em is not null then raise exception 'Esta prova já foi enviada.'; end if;
  return json_build_object(
    'aluno', (select split_part(nome, ' ', 1) from alunos where id = pa.aluno_id),
    'titulo', p.titulo, 'componente', (select nome from componentes where id = p.componente_id), 'turma', (select nome from turmas where id = p.turma_id),
    'questoes', (select json_agg(json_build_object('enunciado', q.enunciado, 'alternativas', q.alternativas, 'imagem', q.imagem, 'fonte', q.fonte, 'adaptada', q.adaptada) order by o.n)
                 from unnest(pa.ordem) with ordinality o(i, n) join questoes q on q.id = p.questoes[o.i]));
end $$;

-- Envia as respostas (na ordem da prova do aluno), corrige e trava novo envio
create or replace function public.prova_online_enviar(p_codigo text, p_respostas int[]) returns json language plpgsql security definer set search_path = public as $$
declare pa provas_alunos; p provas; n int := 0; i int;
begin
  select * into pa from provas_alunos where codigo = upper(trim(p_codigo)) for update;
  if pa.id is null then raise exception 'Código não encontrado.'; end if;
  select * into p from provas where id = pa.prova_id;
  if not p.online_aberta then raise exception 'A prova foi encerrada pelo professor.'; end if;
  if pa.online_enviado_em is not null or pa.corrigido_em is not null then raise exception 'Esta prova já foi enviada.'; end if;
  for i in 1 .. coalesce(array_length(pa.ordem, 1), 0) loop
    if p_respostas[i] is not null and p_respostas[i] = (select correta from questoes where id = p.questoes[pa.ordem[i]]) then n := n + 1; end if;
  end loop;
  update provas_alunos set respostas = p_respostas, acertos = n, corrigido_em = now(), online_enviado_em = now() where id = pa.id;
  return json_build_object('ok', true);
end $$;
grant execute on function public.prova_online_abrir(text) to anon, authenticated;
grant execute on function public.prova_online_enviar(text, int[]) to anon, authenticated;

-- Discriminação: bullying, racismo, discriminação, LGBTfobia, outra = −15 do aluno e da turma
alter table public.registros_conduta add column if not exists categoria text check (categoria in ('bullying', 'racismo', 'discriminacao', 'lgbtfobia', 'outra'));
alter table public.registros_conduta drop constraint if exists registros_conduta_check;
alter table public.registros_conduta drop constraint if exists registros_conduta_tipo_check;
alter table public.registros_conduta add constraint registros_conduta_tipo_check check (tipo in ('positivo', 'negativo', 'ocorrencia', 'discriminacao'));
alter table public.registros_conduta add constraint registros_conduta_check check (
  (tipo = 'positivo' and pontos between 1 and 3 and gravidade is null and categoria is null)
  or (tipo = 'negativo' and pontos between -3 and -1 and gravidade is null and categoria is null)
  or (tipo = 'ocorrencia' and aluno_id is not null and categoria is null and ((gravidade = 'leve' and pontos = -2) or (gravidade = 'grave' and pontos = -5) or (gravidade = 'gravissima' and pontos = -10)))
  or (tipo = 'discriminacao' and aluno_id is not null and categoria is not null and gravidade is null and pontos = -15));

-- Ocorrências e discriminação: só quem registrou, o pedagogo, a direção e o admin
drop policy if exists conduta_ler on public.registros_conduta;
create policy conduta_ler on public.registros_conduta for select to authenticated using (registrado_por = auth.uid() or public.gere_turma(turma_id) or (tipo in ('positivo', 'negativo') and public.atua_na_turma(turma_id)));

-- Nota 10: discriminação desconta também da turma
do $$ declare d text; begin
  d := pg_get_functiondef('public.nota10(uuid,int,int)'::regprocedure);
  d := replace(d, $x$(aluno_id is null or tipo = 'ocorrencia')$x$, $x$(aluno_id is null or tipo in ('ocorrencia', 'discriminacao'))$x$);
  execute d;
end $$;

-- Monitoramento de Combate à Discriminação (só pedagogo, direção e admin)
create or replace function public.monitor_discriminacao(p_escola uuid, p_ano int) returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not (eh_admin() or eh_pedagogo_da(p_escola)) then raise exception 'Acesso restrito ao pedagogo e à direção.'; end if;
  return (with r as (
      select r.categoria, r.data, t.nome turma, (select numero from trimestres x join escolas e on e.id = p_escola where x.rede_id = e.rede_id and x.ano_letivo = p_ano and r.data between x.inicio and x.fim) tri
      from registros_conduta r join turmas t on t.id = r.turma_id
      where t.escola_id = p_escola and r.tipo = 'discriminacao' and extract(year from r.data) = p_ano)
    select json_build_object(
      'total', (select count(*) from r),
      'por_tipo', (select json_object_agg(categoria, n) from (select categoria, count(*) n from r group by 1) x),
      'por_turma', (select json_object_agg(turma, n) from (select turma, count(*) n from r group by 1 order by 2 desc) x),
      'por_mes', (select json_object_agg(m, n) from (select to_char(data, 'MM') m, count(*) n from r group by 1 order by 1) x),
      'por_trimestre', (select json_object_agg(coalesce(tri, 0), n) from (select tri, count(*) n from r group by 1 order by 1) x)));
end $$;
grant execute on function public.monitor_discriminacao(uuid, int) to authenticated;
select 'ok' resultado;
