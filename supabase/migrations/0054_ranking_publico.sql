-- DUCAI 0054 (pedido do usuário, 18/12/2026): ranking público das TURMAS Nota 10 (sem alunos), aberto por QR Code.
-- O cálculo é o mesmo da tela Nota 10; aqui só saem nome da turma, nota e posição.
do $$ declare d text;
begin
  select pg_get_functiondef('public.nota10(uuid,int,int)'::regprocedure) into d;
  d := replace(d, 'public.atua_na_turma(t.id))', '(public.atua_na_turma(t.id) or current_setting(''ducai.publico'', true) = ''1''))');
  execute d;
end $$;

create or replace function public.ranking_publico(p_escola uuid) returns json language plpgsql security definer set search_path = public as $$
declare e record; a int; tri int; r json;
begin
  select es.id, es.nome, es.rede_id into e from escolas es where es.id = p_escola;
  if e.id is null then raise exception 'Escola não encontrada.'; end if;
  a := ano_ativo_escola(p_escola);
  select numero into tri from trimestres where rede_id = e.rede_id and ano_letivo = a and inicio <= hoje_br() order by numero desc limit 1;
  tri := coalesce(tri, 1);
  perform set_config('ducai.publico', '1', true);
  r := nota10(p_escola, a, tri);
  perform set_config('ducai.publico', '', true);
  return json_build_object('escola', e.nome, 'ano', a, 'trimestre', tri,
    'turmas', coalesce((select json_agg(json_build_object('turma', x->>'nome', 'nota', (x->>'nota')::numeric)) from json_array_elements(r->'turmas') x), '[]'));
end $$;
revoke execute on function public.ranking_publico(uuid) from public;
grant execute on function public.ranking_publico(uuid) to anon, authenticated;
-- Nota 10: só as turmas do ano consultado
do $$ declare d text;
begin
  select pg_get_functiondef('public.nota10(uuid,int,int)'::regprocedure) into d;
  d := replace(d, 'where t.escola_id = p_escola and t.dono_id is null and (public.atua_na_turma', 'where t.escola_id = p_escola and t.dono_id is null and t.ano_letivo = p_ano and (public.atua_na_turma');
  execute d;
end $$;
