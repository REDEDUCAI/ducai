-- Provas: modelo montado fora da turma + cópias vinculadas às turmas; questões ADAPTADAS pelo professor
alter table public.provas alter column turma_id drop not null;
alter table public.provas add column if not exists modelo_id uuid references public.provas(id) on delete set null;
alter table public.provas add column if not exists ano int;
alter table public.provas add column if not exists escola_id uuid references public.escolas(id) on delete set null;

-- Cópia editada de uma questão do banco: leva o selo ADAPTADA e mantém a fonte; o original não muda
alter table public.questoes add column if not exists origem_id uuid references public.questoes(id) on delete set null;
alter table public.questoes add column if not exists adaptada boolean not null default false;

-- Questão adaptada: o autor e quem acessa a prova que a usa podem ler
create or replace function public.questao_em_prova_visivel(p_q uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from provas p where p_q = any(p.questoes) and (p.criado_por = auth.uid() or (p.turma_id is not null and pode_prova_turma(p.turma_id, p.componente_id))))
$$;
grant execute on function public.questao_em_prova_visivel(uuid) to authenticated;
drop policy if exists questoes_ler on public.questoes;
create policy questoes_ler on public.questoes for select to authenticated using (situacao = 'aprovada' or autor_id = auth.uid() or public.eh_admin() or public.eh_pedagogo_da(escola_id) or (adaptada and public.questao_em_prova_visivel(id)));

drop policy if exists provas_todas on public.provas;
drop policy if exists provas_ler on public.provas;
drop policy if exists provas_criar on public.provas;
drop policy if exists provas_editar on public.provas;
drop policy if exists provas_apagar on public.provas;
create policy provas_ler on public.provas for select to authenticated using (case when turma_id is null then criado_por = auth.uid() or public.eh_admin() else public.pode_prova_turma(turma_id, componente_id) end);
create policy provas_criar on public.provas for insert to authenticated with check (criado_por = auth.uid() and (turma_id is null or public.pode_prova_turma(turma_id, componente_id)));
create policy provas_editar on public.provas for update to authenticated using (case when turma_id is null then criado_por = auth.uid() or public.eh_admin() else public.pode_prova_turma(turma_id, componente_id) end) with check (turma_id is null or public.pode_prova_turma(turma_id, componente_id));
create policy provas_apagar on public.provas for delete to authenticated using (case when turma_id is null then criado_por = auth.uid() or public.eh_admin() else public.pode_prova_turma(turma_id, componente_id) end);

-- Vincula cópias da prova às turmas e gera uma prova individual (ordem embaralhada) para cada aluno ativo
create or replace function public.vincular_prova(p_modelo uuid, p_turmas uuid[]) returns int language plpgsql security definer set search_path = public as $$
declare m provas; t uuid; nova uuid; n int := 0; a record;
begin
  select * into m from provas where id = p_modelo;
  if not (m.criado_por = auth.uid() or eh_admin() or (m.turma_id is not null and pode_prova_turma(m.turma_id, m.componente_id))) then raise exception 'Sem acesso à prova.'; end if;
  if coalesce(array_length(m.questoes, 1), 0) = 0 then raise exception 'A prova não tem questões.'; end if;
  foreach t in array p_turmas loop
    if not pode_prova_turma(t, m.componente_id) then raise exception 'Você não tem acesso a uma das turmas escolhidas.'; end if;
    insert into provas (turma_id, componente_id, tipo, trimestre, titulo, data, habilidades, questoes, modelo_id, ano, escola_id, criado_por)
      values (t, m.componente_id, m.tipo, m.trimestre, m.titulo, m.data, m.habilidades, m.questoes, m.id, m.ano, (select escola_id from turmas where id = t), auth.uid()) returning id into nova;
    for a in select id from alunos where turma_id = t and ativo loop
      insert into provas_alunos (prova_id, aluno_id, ordem)
        select nova, a.id, array_agg(i order by random()) from generate_series(1, array_length(m.questoes, 1)) i;
    end loop;
    n := n + 1;
  end loop;
  return n;
end $$;
grant execute on function public.vincular_prova(uuid, uuid[]) to authenticated;

-- Inclui na prova da turma os alunos cadastrados depois
create or replace function public.atualizar_alunos_prova(p_prova uuid) returns int language plpgsql security definer set search_path = public as $$
declare p provas; n int;
begin
  select * into p from provas where id = p_prova;
  if not pode_prova_turma(p.turma_id, p.componente_id) then raise exception 'Sem acesso.'; end if;
  insert into provas_alunos (prova_id, aluno_id, ordem)
    select p.id, a.id, (select array_agg(i order by random()) from generate_series(1, array_length(p.questoes, 1)) i)
    from alunos a where a.turma_id = p.turma_id and a.ativo and not exists (select 1 from provas_alunos x where x.prova_id = p.id and x.aluno_id = a.id);
  get diagnostics n = row_count; return n;
end $$;
grant execute on function public.atualizar_alunos_prova(uuid) to authenticated;

-- Correção pelo código do QR (câmera): acha a prova individual pelo código
create or replace function public.corrigir_por_codigo(p_codigo text, p_respostas int[]) returns json language plpgsql security definer set search_path = public as $$
declare pa provas_alunos; n int;
begin
  select * into pa from provas_alunos where codigo = upper(p_codigo);
  if pa.id is null then raise exception 'Código não encontrado.'; end if;
  n := corrigir_prova(pa.id, p_respostas);
  return json_build_object('acertos', n, 'aluno', (select nome from alunos where id = pa.aluno_id), 'total', array_length(pa.ordem, 1));
end $$;
grant execute on function public.corrigir_por_codigo(text, int[]) to authenticated;
select 'ok' resultado;
