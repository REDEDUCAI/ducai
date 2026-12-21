-- Nota 10: fechamento automático (pedido do usuário, 21/12/2026: "calculadas sozinhas, sem interferência humana").
-- Cada trimestre fecha sozinho depois do fim do trimestre + dias de encerramento da rede; o anual fecha quando os 3 estiverem fechados
-- e o 3º trimestre tiver terminado. fechado_por fica vazio (= automático). Roda ao abrir a tela Nota 10 (sem custo de agendador).
alter table public.nota10_fechamentos alter column fechado_por drop not null;
alter table public.nota10_fechamentos add column if not exists automatico boolean not null default false;

create or replace function public._nota10_gravar(p_escola uuid, p_ano int, p_tri int, p_auto boolean) returns json language plpgsql security definer set search_path = public as $$
declare r json; faltam int;
begin
  if p_tri between 1 and 3 then
    r := nota10(p_escola, p_ano, p_tri);
  else
    select 3 - count(*) into faltam from nota10_fechamentos where escola_id = p_escola and ano = p_ano and trimestre between 1 and 3;
    if faltam > 0 then raise exception 'Feche os três trimestres antes do Nota 10 anual.'; end if;
    with f as (select trimestre, resultado from nota10_fechamentos where escola_id = p_escola and ano = p_ano and trimestre between 1 and 3),
    pa as (select (x->>'id')::uuid id, x->>'nome' nome, (x->>'numero')::int numero, (x->>'turma_id')::uuid turma_id, f.trimestre t, (x->>'nota')::numeric nota
           from f, json_array_elements(f.resultado->'alunos') x),
    pt as (select (x->>'id')::uuid id, x->>'nome' nome, f.trimestre t, (x->>'nota')::numeric nota
           from f, json_array_elements(f.resultado->'turmas') x),
    peso as (select * from (values (1, 0.3), (2, 0.3), (3, 0.4)) v(t, w)),
    aa as (select pa.id, max(nome) nome, max(numero) numero, max(turma_id::text)::uuid turma_id,
             round(sum(nota * w) / nullif(sum(w) filter (where nota is not null), 0), 1) nota,
             json_object_agg(pa.t, nota) por_trimestre
           from pa join peso using (t) group by pa.id),
    ta as (select pt.id, max(nome) nome, round(sum(nota * w) / nullif(sum(w) filter (where nota is not null), 0), 1) nota, json_object_agg(pt.t, nota) por_trimestre
           from pt join peso using (t) group by pt.id)
    select json_build_object('alunos', coalesce((select json_agg(aa order by nota desc nulls last) from aa), '[]'),
                             'turmas', coalesce((select json_agg(ta order by nota desc nulls last) from ta), '[]')) into r;
  end if;
  insert into nota10_fechamentos (escola_id, ano, trimestre, resultado, fechado_por, automatico)
    values (p_escola, p_ano, p_tri, r, case when p_auto then null else auth.uid() end, p_auto)
    on conflict (escola_id, ano, trimestre) do update set resultado = excluded.resultado, fechado_por = excluded.fechado_por, fechado_em = now(), automatico = excluded.automatico;
  return r;
end $$;
revoke execute on function public._nota10_gravar(uuid, int, int, boolean) from public, anon, authenticated;

create or replace function public.fechar_nota10(p_escola uuid, p_ano int, p_tri int) returns json language plpgsql security definer set search_path = public as $$
begin
  if not (eh_admin() or eh_pedagogo_da(p_escola)) then raise exception 'Só o pedagogo ou o administrador fecha o Nota 10.'; end if;
  return _nota10_gravar(p_escola, p_ano, p_tri, false);
end $$;
grant execute on function public.fechar_nota10(uuid, int, int) to authenticated;

create or replace function public.nota10_fechar_auto(p_escola uuid, p_ano int) returns int language plpgsql security definer set search_path = public as $$
declare t record; n int := 0; hoje date := (now() at time zone 'America/Sao_Paulo')::date; v_rede uuid; dias int;
begin
  if auth.uid() is null then return 0; end if;
  select e.rede_id, coalesce(r.dias_encerramento, 7) into v_rede, dias from escolas e left join redes r on r.id = e.rede_id where e.id = p_escola;
  for t in select numero, fim from trimestres where ano_letivo = p_ano and (rede_id = v_rede or (v_rede is null and rede_id is null)) order by numero loop
    if t.fim + dias < hoje and not exists (select 1 from nota10_fechamentos where escola_id = p_escola and ano = p_ano and trimestre = t.numero) then
      perform _nota10_gravar(p_escola, p_ano, t.numero, true); n := n + 1;
    end if;
  end loop;
  if (select count(*) from nota10_fechamentos where escola_id = p_escola and ano = p_ano and trimestre between 1 and 3) = 3
     and not exists (select 1 from nota10_fechamentos where escola_id = p_escola and ano = p_ano and trimestre = 0) then
    perform _nota10_gravar(p_escola, p_ano, 0, true); n := n + 1;
  end if;
  return n;
end $$;
grant execute on function public.nota10_fechar_auto(uuid, int) to authenticated;
select 'ok' resultado;
