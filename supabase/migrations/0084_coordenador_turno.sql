-- DUCAI 0084 (decisão do usuário, 21/12/2026): coordenador(a) de turno (Regimento Comum, arts. 50 a 53).
-- A secretaria vincula o coordenador ao(s) turno(s) (lotacoes.turnos). Nas turmas do turno ele registra
-- conduta e ocorrências (Nota 10) e vê a Busca Ativa (frequência). Integral ou sem turno = todos os turnos.
create or replace function public.coordena_turma(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from turmas t
    join lotacoes l on l.escola_id = t.escola_id and l.perfil_id = auth.uid()
    join escola_cargos c on c.escola_id = l.escola_id and c.codigo = l.cargo and c.ativo and c.nivel = 'coordenacao'
    where t.id = p_turma and t.dono_id is null
      and (cardinality(l.turnos) = 0 or 'Integral' = any(l.turnos) or t.turno = any(l.turnos)))
$$;
revoke execute on function public.coordena_turma(uuid) from public, anon;
grant execute on function public.coordena_turma(uuid) to authenticated;

-- Registrar conduta/ocorrência e ver o ranking da turma (mesmo alcance do padrinho)
create or replace function public.atua_na_turma(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select gere_turma(p_turma) or exists (select 1 from vinculos v where v.turma_id = p_turma and v.professor_id = auth.uid())
    or exists (select 1 from turmas where id = p_turma and (dono_id = auth.uid() or padrinho_id = auth.uid()))
    or coordena_turma(p_turma)
$$;

-- Leitura das turmas, alunos e Busca Ativa do turno (só leitura)
drop policy if exists turmas_coordenacao on public.turmas;
create policy turmas_coordenacao on public.turmas for select to authenticated using (dono_id is null and liberada and public.coordena_turma(id));
drop policy if exists alunos_coordenacao on public.alunos;
create policy alunos_coordenacao on public.alunos for select to authenticated using (public.coordena_turma(turma_id));
drop policy if exists busca_ativa_coordenacao on public.busca_ativa;
create policy busca_ativa_coordenacao on public.busca_ativa for select to authenticated using (public.coordena_turma(turma_id));
drop policy if exists busca_ativa_acoes_coordenacao on public.busca_ativa_acoes;
create policy busca_ativa_acoes_coordenacao on public.busca_ativa_acoes for select to authenticated
  using (exists (select 1 from public.busca_ativa b where b.id = caso_id and public.coordena_turma(b.turma_id)));

create or replace function public.busca_ativa_frequencia()
returns table (aluno_id uuid, aluno text, turma_id uuid, turma text, aulas int, faltas int, pct_faltas numeric, caso_id uuid, nivel text)
language sql stable security definer set search_path = public as $$
  with al as (
    select a.id, a.nome, a.turma_id from alunos a join turmas t on t.id = a.turma_id
     where a.ativo and t.dono_id is null and (gere_turma(a.turma_id) or coordena_turma(a.turma_id))
  ),
  au as (select turma_id, sum(aulas)::int aulas from diario_aulas where turma_id in (select turma_id from al) group by 1),
  fa as (
    select f.aluno_id, sum(f.faltas)::int faltas from diario_faltas f join diario_aulas d on d.id = f.aula_id
     where f.aluno_id in (select id from al) group by 1
  ),
  ini as (select aluno_id, sum(coalesce(faltas, 0))::int faltas from notas_iniciais where aluno_id in (select id from al) group by 1)
  select al.id, al.nome, al.turma_id, t.nome, coalesce(au.aulas, 0),
         coalesce(fa.faltas, 0) + coalesce(ini.faltas, 0),
         case when coalesce(au.aulas, 0) > 0 then round(100.0 * (coalesce(fa.faltas, 0) + coalesce(ini.faltas, 0)) / au.aulas, 1) else 0 end,
         b.id, b.nivel
    from al join turmas t on t.id = al.turma_id
    left join au on au.turma_id = al.turma_id left join fa on fa.aluno_id = al.id left join ini on ini.aluno_id = al.id
    left join busca_ativa b on b.aluno_id = al.id
$$;

-- Aba Coordenadores: a secretaria (e a direção/admin) lê as lotações e define o turno do coordenador
drop policy if exists lotacoes_secretaria on public.lotacoes;
create policy lotacoes_secretaria on public.lotacoes for select to authenticated using (public.tem_nivel(escola_id, array['secretaria','gestao']));
create or replace function public.definir_turnos_coordenador(p_usuario uuid, p_escola uuid, p_turnos text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (eh_admin() or tem_nivel(p_escola, array['secretaria','gestao'])) then raise exception 'Só a secretaria da escola define o turno do coordenador.'; end if;
  update lotacoes l set turnos = coalesce(p_turnos, '{}')
    from escola_cargos c where c.escola_id = l.escola_id and c.codigo = l.cargo and c.nivel = 'coordenacao'
     and l.perfil_id = p_usuario and l.escola_id = p_escola;
end $$;
revoke execute on function public.definir_turnos_coordenador(uuid, uuid, text[]) from public, anon;
grant execute on function public.definir_turnos_coordenador(uuid, uuid, text[]) to authenticated;

-- REGRA (usuário, 21/12/2026): a Estrutura da escola é vista por todos da escola, mas só a rede (SEMED gestão, admin)
-- e a secretaria escolar editam (lotam e removem a equipe). O cargo de direção continua só com o administrador.
create or replace function public.gere_estrutura(p_escola uuid) returns boolean language sql stable security definer set search_path = public as $$
  select public.eh_admin() or public.tem_nivel(p_escola, array['secretaria'])
    or exists (select 1 from semed_membros m join escolas e on e.rede_id = m.rede_id
                where e.id = p_escola and m.perfil_id = auth.uid() and m.nivel = 'gestao')
$$;
drop policy if exists lotacoes_escola on public.lotacoes;
create policy lotacoes_escola on public.lotacoes for select to authenticated
  using (escola_id = public.minha_escola() or public.tem_nivel(escola_id, array['gestao','pedagogico','coordenacao','docente','secretaria','apoio','auxiliar']));
select 'ok';
