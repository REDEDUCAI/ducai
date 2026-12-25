-- DUCAI 0327: retaguarda, etapa 4. A equipe da rede trabalha dentro de cada escola da própria rede.
-- A pessoa "entra" em uma escola por vez (perfis.rede_escola_id) e o banco só abre os dados dessa escola:
-- nada de outra rede, de escola não ativada nem de Conta Pessoal.
-- Decisões do usuário (25/12/2026):
--   Gestão da rede: todas as funções da escola, inclusive matrícula e definição de supervisor e orientador.
--   Pedagógico da rede: funções pedagógicas, inclusive aprovar planos e PEI; não matricula nem define supervisor.
--   Família, saúde e laudo: na equipe da rede, só a Gestão vê.
alter table public.perfis add column if not exists rede_escola_id uuid references public.escolas(id) on delete set null;

-- Nível da pessoa na rede da escola em que ela entrou; nulo para qualquer outra escola
create or replace function public.nivel_rede(p_escola uuid) returns text language sql stable security definer set search_path = public as $$
  select m.nivel from perfis p join escolas e on e.id = p.rede_escola_id and e.modo = 'institucional' and not e.demo
    join semed_membros m on m.rede_id = e.rede_id and m.perfil_id = p.id
   where p.id = auth.uid() and p.rede_escola_id = p_escola and p.papel <> 'pendente' and p.modo_trabalho is distinct from 'autonomo'
$$;
-- Escola em que a pessoa está pela rede agora (nulo = trabalha só com os vínculos próprios)
create or replace function public.foco_rede() returns uuid language sql stable security definer set search_path = public as $$
  select rede_escola_id from perfis where id = auth.uid() and nivel_rede(rede_escola_id) is not null
$$;
-- Nível de escola de quem tem lotação nela; enquanto a pessoa está em outra escola pela rede, a lotação não vale
create or replace function public.tem_lotacao(p_escola uuid, p_niveis text[]) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from lotacoes l join escola_cargos c on c.escola_id = l.escola_id and c.codigo = l.cargo
                 where l.perfil_id = auth.uid() and l.escola_id = p_escola and c.ativo and c.nivel = any(p_niveis))
     and coalesce(foco_rede(), p_escola) = p_escola
$$;
create or replace function public.tem_nivel(p_escola uuid, p_niveis text[]) returns boolean language sql stable security definer set search_path = public as $$
  select tem_lotacao(p_escola, p_niveis)
      or coalesce(case nivel_rede(p_escola) when 'gestao' then array['gestao', 'pedagogico', 'secretaria'] when 'pedagogico' then array['pedagogico'] end && p_niveis, false)
$$;
create or replace function public.eh_pedagogo_da(escola uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(meu_papel() = 'pedagogo' and minha_escola() = escola and coalesce(foco_rede(), escola) = escola, false) or tem_nivel(escola, array['gestao', 'pedagogico'])
$$;
-- Está na escola só pelo nível Pedagógico da rede, sem função própria nela: não matricula nem vê família, saúde e laudo
create or replace function public.so_pedagogico_rede(p_escola uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(nivel_rede(p_escola) = 'pedagogico', false) and not eh_admin()
     and not coalesce(meu_papel() = 'pedagogo' and minha_escola() = p_escola, false)
     and not tem_lotacao(p_escola, array['gestao', 'pedagogico', 'secretaria'])
$$;
create or replace function public.gere_estrutura(p_escola uuid) returns boolean language sql stable security definer set search_path = public as $$
  select eh_admin() or tem_nivel(p_escola, array['secretaria'])
$$;
create or replace function public.pode_virada(p_escola uuid) returns boolean language sql stable security definer set search_path = public as $$
  select eh_admin() or tem_nivel(p_escola, array['secretaria'])
$$;
create or replace function public.em_rede() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select p.modo_trabalho is distinct from 'autonomo'
      and ((p.escola_id is not null and e.modo is distinct from 'avulsa') or exists (select 1 from semed_membros s where s.perfil_id = p.id))
    from perfis p left join escolas e on e.id = p.escola_id where p.id = auth.uid()), false)
$$;

-- Funções do pedagogo supervisor: valem também para a equipe da rede, na escola em que entrou
create or replace function public.supervisiona(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null and (t.pedagogo_id = auth.uid() or nivel_rede(t.escola_id) is not null))
$$;
CREATE OR REPLACE FUNCTION public.checar_aprovacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.status in ('aprovado', 'devolvido') and new.status is distinct from old.status then
    if not (public.eh_admin() or public.supervisiona(new.turma_id)) then
      raise exception 'Somente o pedagogo supervisor desta turma ou a equipe da rede pode aprovar ou devolver o plano.';
    end if;
  end if;
  return new;
end $function$;
CREATE OR REPLACE FUNCTION public.monta_horario(p_turma uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select eh_admin() or exists (select 1 from turmas t where t.id = p_turma
    and (supervisiona(t.id) or t.dono_id = auth.uid() or tem_nivel(t.escola_id, array['secretaria'])))
$function$;
CREATE OR REPLACE FUNCTION public.pedagogo_vinculado(p_turma uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(eh_admin() or (gere_turma(p_turma) and exists (select 1 from turmas t where t.id = p_turma and (auth.uid() in (t.pedagogo_id, t.orientador_id) or supervisiona(t.id)))), false)
$function$;
drop policy lembretes_enviar on public.lembretes;
create policy lembretes_enviar on public.lembretes for insert to authenticated with check (autor_id = auth.uid() and gere_turma(turma_id) and (eh_admin() or supervisiona(turma_id))
  and exists (select 1 from vinculos v where v.turma_id = lembretes.turma_id and v.componente_id = lembretes.componente_id and v.professor_id = lembretes.professor_id));

-- Família, saúde e laudo
create or replace function public.pei_familia(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null and not so_pedagogico_rede(t.escola_id)
    and (gere_turma(t.id) or tem_nivel(t.escola_id, array['secretaria'])))
$$;
CREATE OR REPLACE FUNCTION public.abrir_educacao_especial(p_aluno uuid, p_ano integer, p_semestre integer DEFAULT 1)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare tu uuid; l jsonb; p jsonb; c jsonb; h jsonb; fam boolean; gestor boolean;
begin
  select turma_id into tu from alunos where id = p_aluno;
  if tu is null or not (le_diario(tu) or atende_pei(p_aluno)) then raise exception 'Você não tem acesso a este aluno.'; end if;
  gestor := gere_turma(tu) and pei_familia(tu); fam := (pei_familia(tu) or atende_pei(p_aluno)); c := pei_cadastro(p_aluno);
  select jsonb_build_object('dados', x.dados, 'status', x.status, 'observacao_pedagogo', x.observacao_pedagogo, 'atualizado_em', x.atualizado_em)
    into p from alunos_pei x where x.aluno_id = p_aluno and x.ano_letivo = p_ano and x.semestre = p_semestre;
  if not fam then c := c - pei_restritos(); if p is not null then p := jsonb_set(p, '{dados}', (p->'dados') - pei_restritos()); end if; end if;
  if gestor then select to_jsonb(x) into l from alunos_laudos x where x.aluno_id = p_aluno; end if;
  select coalesce(jsonb_agg(jsonb_build_object('acao', x.acao, 'observacao', x.observacao, 'em', x.em, 'nome', pf.nome) order by x.em), '[]') into h
    from pei_historico x left join perfis pf on pf.id = x.perfil_id where x.aluno_id = p_aluno and x.ano_letivo = p_ano and x.semestre = p_semestre;
  insert into acessos_sensiveis (aluno_id, perfil_id, tipo)
  select p_aluno, auth.uid(), k from unnest(array[case when l is not null then 'laudo' end, 'pei']) k
   where k is not null and not exists (select 1 from acessos_sensiveis a where a.aluno_id = p_aluno and a.perfil_id = auth.uid() and a.tipo = k and a.em > now() - interval '10 minutes');
  return jsonb_build_object('laudo', l, 'pei', p, 'cadastro', c, 'historico', h, 'familia', fam, 'gestor', gestor, 'pedagogo', pei_pedagogo(tu), 'aee', (select perfil_id from alunos_aee where aluno_id = p_aluno));
end $function$;
CREATE OR REPLACE FUNCTION public.salvar_laudo(p_aluno uuid, p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not exists (select 1 from alunos a where a.id = p_aluno and gere_turma(a.turma_id) and pei_familia(a.turma_id)) then raise exception 'Só a equipe gestora registra o laudo.'; end if;
  insert into alunos_laudos (aluno_id, descricao, data_laudo, profissional, observacao, atualizado_por, atualizado_em)
  values (p_aluno, p->>'descricao', nullif(p->>'data_laudo', '')::date, p->>'profissional', p->>'observacao', auth.uid(), now())
  on conflict (aluno_id) do update set descricao = excluded.descricao, data_laudo = excluded.data_laudo, profissional = excluded.profissional,
    observacao = excluded.observacao, atualizado_por = excluded.atualizado_por, atualizado_em = excluded.atualizado_em;
end $function$;
drop policy laudo_gestor on public.alunos_laudos;
create policy laudo_gestor on public.alunos_laudos for all to authenticated using (exists (select 1 from alunos a where a.id = aluno_id and gere_turma(a.turma_id) and pei_familia(a.turma_id)))
  with check (exists (select 1 from alunos a where a.id = aluno_id and gere_turma(a.turma_id) and pei_familia(a.turma_id)));
drop policy estudantes_ler on public.estudantes;
create policy estudantes_ler on public.estudantes for select to authenticated using (pode_virada(escola_id) or (tem_nivel(escola_id, array['gestao', 'pedagogico']) and not so_pedagogico_rede(escola_id)));
drop policy estudantes_matricula_ativa on public.estudantes;
create policy estudantes_matricula_ativa on public.estudantes for select to authenticated using (exists (select 1 from alunos a join turmas t on t.id = a.turma_id
  where a.estudante_id = estudantes.id and a.ativo and equipe_da_escola(t.escola_id) and not so_pedagogico_rede(t.escola_id)));

-- Contas Pessoais isoladas: estas regras olhavam só a escola, sem separar a turma própria do professor
drop policy alunos_ler on public.alunos;
create policy alunos_ler on public.alunos for select to authenticated using (admin_da_turma_rede(turma_id)
  or exists (select 1 from turmas t where t.id = alunos.turma_id and t.dono_id is null and eh_pedagogo_da(t.escola_id))
  or exists (select 1 from vinculos v where v.turma_id = alunos.turma_id and v.professor_id = auth.uid()));
drop policy vinculos_ler on public.vinculos;
create policy vinculos_ler on public.vinculos for select to authenticated using (professor_id = auth.uid() or eh_admin()
  or exists (select 1 from turmas t where t.id = vinculos.turma_id and t.dono_id is null and eh_pedagogo_da(t.escola_id)));
drop policy acomp_equipe on public.acompanhamentos;
create policy acomp_equipe on public.acompanhamentos for select to authenticated using (exists (select 1 from turmas t where t.id = acompanhamentos.turma_id and t.dono_id is null and equipe_da_escola(t.escola_id)));
drop policy conduta_equipe on public.registros_conduta;
create policy conduta_equipe on public.registros_conduta for select to authenticated using (exists (select 1 from turmas t where t.id = registros_conduta.turma_id and t.dono_id is null and equipe_da_escola(t.escola_id)));

-- Quem está em uma escola pela rede vê só as turmas dela, mesmo tendo vínculo em outra
drop policy turmas_ler on public.turmas;
create policy turmas_ler on public.turmas for select to authenticated using (dono_id = auth.uid() or (dono_id is null and coalesce((select foco_rede()), escola_id) = escola_id
  and ((liberada and (escola_id = minha_escola() or eh_admin() or eh_pedagogo_da(escola_id) or tem_nivel(escola_id, array['secretaria']) or tem_vinculo_turma(id)))
    or (not liberada and pode_virada(escola_id)))));

-- Entrar em uma escola da rede (nulo = sair e ficar só com as funções da rede)
create or replace function public.entrar_escola_rede(p_escola uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from semed_membros where perfil_id = auth.uid()) then raise exception 'Só a equipe da rede entra nas escolas da rede.'; end if;
  if p_escola is not null and not exists (select 1 from escolas e join semed_membros m on m.rede_id = e.rede_id and m.perfil_id = auth.uid()
      where e.id = p_escola and e.modo = 'institucional' and not e.demo) then raise exception 'Esta escola não está ativa na sua rede.'; end if;
  update perfis set modo_trabalho = 'rede', rede_escola_id = p_escola where id = auth.uid();
end $$;
CREATE OR REPLACE FUNCTION public.selecionar_vinculo(p_modo text, p_escola uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v uuid;
begin
  select escola_id into v from perfis where id = auth.uid();
  if p_modo = 'rede' then
    if v is null and not exists (select 1 from semed_membros where perfil_id = auth.uid()) then raise exception 'Você não tem vínculo com uma rede.'; end if;
    update perfis set modo_trabalho = 'rede', escola_ativa_id = v, rede_escola_id = null where id = auth.uid();
  elsif p_modo = 'autonomo' then
    if not exists (select 1 from perfis where id = auth.uid() and papel = 'professor') then raise exception 'A Conta Pessoal é só para professores.'; end if;
    if p_escola is not null and p_escola is distinct from v
       and not exists (select 1 from atuacoes where perfil_id = auth.uid() and escola_id = p_escola) then
      raise exception 'Escola não está entre as suas.';
    end if;
    update perfis set modo_trabalho = 'autonomo', escola_ativa_id = p_escola where id = auth.uid();
  else raise exception 'Modo inválido.'; end if;
end $function$;
CREATE OR REPLACE FUNCTION public.definir_modo_trabalho(p_modo text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if p_modo not in ('rede', 'autonomo') then raise exception 'Modo inválido.'; end if;
  if p_modo = 'rede' and not exists (select 1 from perfis where id = auth.uid() and escola_id is not null)
     and not exists (select 1 from semed_membros where perfil_id = auth.uid()) then
    raise exception 'Você não tem vínculo com uma rede. Use o modo autônomo.';
  end if;
  if p_modo = 'autonomo' and not exists (select 1 from perfis where id = auth.uid() and papel = 'professor') then
    raise exception 'O uso autônomo é só para professores.';
  end if;
  update perfis set modo_trabalho = p_modo where id = auth.uid();
end $function$;
CREATE OR REPLACE FUNCTION public.meus_acessos()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'foco', foco_rede(), 'foco_nivel', nivel_rede(foco_rede()),
    'semed', coalesce((select jsonb_agg(jsonb_build_object('rede_id', m.rede_id, 'rede', r.nome, 'setor', m.setor, 'nivel', m.nivel)) from semed_membros m join redes r on r.id = m.rede_id where m.perfil_id = auth.uid()), '[]'),
    'escolas', coalesce((select jsonb_agg(distinct jsonb_build_object('escola_id', l.escola_id, 'nivel', c.nivel)) from lotacoes l join escola_cargos c on c.escola_id = l.escola_id and c.codigo = l.cargo where l.perfil_id = auth.uid() and c.ativo), '[]'))
$function$;

revoke execute on function public.entrar_escola_rede(uuid), public.nivel_rede(uuid), public.foco_rede(), public.tem_lotacao(uuid, text[]), public.so_pedagogico_rede(uuid), public.supervisiona(uuid) from public, anon;
grant execute on function public.entrar_escola_rede(uuid), public.nivel_rede(uuid), public.foco_rede(), public.tem_lotacao(uuid, text[]), public.so_pedagogico_rede(uuid), public.supervisiona(uuid) to authenticated;
