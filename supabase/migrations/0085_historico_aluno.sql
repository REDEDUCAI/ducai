-- Ficha do aluno em abas com histórico de um ano para outro e entre escolas (pedido do usuário, 21/12/2026).
-- LGPD: só a equipe (direção, secretaria, pedagogo, coordenação) da escola onde o aluno ESTÁ matriculado vê o
-- histórico; a escola anterior não vê os dados da escola nova (só matrículas de anos anteriores ou já encerradas).

create or replace function public.equipe_da_escola(p_escola uuid) returns boolean language sql stable security definer set search_path = public as $$
  select public.eh_admin() or public.pode_virada(p_escola) or public.eh_pedagogo_da(p_escola)
      or public.tem_nivel(p_escola, array['secretaria', 'gestao', 'pedagogico', 'coordenacao'])
$$;

-- Cadastro (estudantes): também a coordenação e a equipe da escola onde o estudante tem matrícula ativa (transferência)
drop policy if exists estudantes_matricula_ativa on public.estudantes;
create policy estudantes_matricula_ativa on public.estudantes for select to authenticated using (
  exists (select 1 from public.alunos a join public.turmas t on t.id = a.turma_id
          where a.estudante_id = estudantes.id and a.ativo and public.equipe_da_escola(t.escola_id)));

create or replace function public.historico_aluno(p_aluno uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a alunos; t turmas; r jsonb;
begin
  select * into a from alunos where id = p_aluno;
  if not found then return '[]'::jsonb; end if;
  select * into t from turmas where id = a.turma_id;
  if not public.equipe_da_escola(t.escola_id) then raise exception 'Sem acesso ao histórico deste aluno'; end if;
  with recursive cadeia(id) as (
    select origem_id from alunos where id = p_aluno and origem_id is not null
    union select x.origem_id from alunos x join cadeia c on c.id = x.id where x.origem_id is not null
  ), rel as (
    select id from cadeia
    union select id from alunos where a.estudante_id is not null and estudante_id = a.estudante_id
  )
  select coalesce(jsonb_agg(h order by (h->>'ano')::int desc), '[]'::jsonb) into r from (
    select jsonb_build_object(
      'aluno_id', x.id, 'numero', x.numero, 'nome', x.nome, 'ativo', x.ativo, 'turma_id', y.id, 'ano', y.ano_letivo,
      'turma', y.nome, 'serie', y.serie, 'escola', e.nome, 'escola_id', e.id, 'rede_id', e.rede_id,
      'avs', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'componente_id', v.componente_id, 'trimestre', v.trimestre, 'ordem', v.ordem, 'nome', v.nome, 'tipo', v.tipo, 'valor', v.valor, 'sem_paralela', v.sem_paralela,
                'notas_lancamentos', (select coalesce(jsonb_agg(jsonb_build_object('aluno_id', l.aluno_id, 'nota', l.nota)), '[]') from notas_lancamentos l where l.avaliacao_id = v.id and l.aluno_id = x.id),
                'notas_paralela', (select coalesce(jsonb_agg(jsonb_build_object('aluno_id', p.aluno_id, 'nota', p.nota, 'nao_fez', p.nao_fez)), '[]') from notas_paralela p where p.avaliacao_id = v.id and p.aluno_id = x.id))), '[]')
              from notas_avaliacoes v where v.turma_id = y.id and v.ano_letivo = y.ano_letivo),
      'rec', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from notas_recuperacao q where q.turma_id = y.id and q.aluno_id = x.id),
      'rf', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from notas_recuperacao_final q where q.turma_id = y.id and q.aluno_id = x.id),
      'noa', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from notas_noa q where q.turma_id = y.id and q.aluno_id = x.id),
      'ini', (select coalesce(jsonb_agg(to_jsonb(q)), '[]') from notas_iniciais q where q.turma_id = y.id and q.aluno_id = x.id),
      'atestados', (select coalesce(jsonb_agg(jsonb_build_object('aluno_id', q.aluno_id, 'tipo', q.tipo, 'inicio', q.inicio, 'fim', q.fim)), '[]') from atestados q where q.turma_id = y.id and q.aluno_id = x.id),
      'aulas', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'componente_id', d.componente_id, 'data', d.data, 'aulas', d.aulas,
                'diario_faltas', (select coalesce(jsonb_agg(jsonb_build_object('aluno_id', f.aluno_id, 'faltas', f.faltas)), '[]') from diario_faltas f where f.aula_id = d.id and f.aluno_id = x.id))), '[]')
              from diario_aulas d where d.turma_id = y.id),
      'comps_vinculo', (select coalesce(jsonb_agg(distinct vi.componente_id), '[]') from vinculos vi where vi.turma_id = y.id)
    ) h
    from rel join alunos x on x.id = rel.id join turmas y on y.id = x.turma_id join escolas e on e.id = y.escola_id
    where x.id <> p_aluno and (y.ano_letivo < t.ano_letivo or (y.ano_letivo = t.ano_letivo and not x.ativo))
  ) s;
  return r;
end $$;
revoke execute on function public.historico_aluno(uuid) from public, anon;
grant execute on function public.historico_aluno(uuid) to authenticated;
grant execute on function public.equipe_da_escola(uuid) to authenticated;

-- Intervenções e ocorrências da coordenação entram na ficha (usuário, 21/12/2026): a equipe da escola lê
-- todas as intervenções e registros de conduta dos alunos da escola; o coordenador de turno registra intervenções.
drop policy if exists conduta_equipe on public.registros_conduta;
create policy conduta_equipe on public.registros_conduta for select to authenticated using (
  exists (select 1 from public.turmas t where t.id = turma_id and public.equipe_da_escola(t.escola_id)));
drop policy if exists acomp_equipe on public.acompanhamentos;
create policy acomp_equipe on public.acompanhamentos for select to authenticated using (
  exists (select 1 from public.turmas t where t.id = turma_id and public.equipe_da_escola(t.escola_id)));
drop policy if exists acomp_coordenacao on public.acompanhamentos;
create policy acomp_coordenacao on public.acompanhamentos for insert to authenticated with check (public.coordena_turma(turma_id) and autor_id = auth.uid());
