-- Fechamento do Nota 10: guarda o resultado oficial do trimestre (1 a 3) e do ano (0)
create table if not exists public.nota10_fechamentos (
  escola_id uuid not null references public.escolas(id) on delete cascade,
  ano int not null, trimestre int not null check (trimestre between 0 and 3),
  resultado json not null,
  fechado_por uuid not null default auth.uid() references public.perfis(id), fechado_em timestamptz not null default now(),
  primary key (escola_id, ano, trimestre));
alter table public.nota10_fechamentos enable row level security;
drop policy if exists nota10_ler on public.nota10_fechamentos;
create policy nota10_ler on public.nota10_fechamentos for select to authenticated using (public.eh_admin() or public.eh_pedagogo_da(escola_id) or exists (select 1 from turmas t where t.escola_id = nota10_fechamentos.escola_id and t.dono_id is null and public.atua_na_turma(t.id)));
grant select on public.nota10_fechamentos to authenticated;

-- Trimestre: grava o ranking calculado pelo sistema. Anual: 30/30/40 dos três trimestres fechados (mesmos pesos do Regimento Comum).
create or replace function public.fechar_nota10(p_escola uuid, p_ano int, p_tri int) returns json language plpgsql security definer set search_path = public as $$
declare r json; faltam int;
begin
  if not (eh_admin() or eh_pedagogo_da(p_escola)) then raise exception 'Só o pedagogo ou o administrador fecha o Nota 10.'; end if;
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
  insert into nota10_fechamentos (escola_id, ano, trimestre, resultado) values (p_escola, p_ano, p_tri, r)
    on conflict (escola_id, ano, trimestre) do update set resultado = excluded.resultado, fechado_por = auth.uid(), fechado_em = now();
  return r;
end $$;
grant execute on function public.fechar_nota10(uuid, int, int) to authenticated;
select 'ok' resultado;
