-- DUCAI 0089 (pedido do usuário, 22/12/2026): PEI no modelo da rede de Guarapari (14 seções), com fluxo igual ao do Plano de Ensino.
-- Um PEI por aluno, ano e semestre; conteúdo em "dados"; situação rascunho > enviado > aprovado/devolvido; histórico.
-- Dados familiares e de saúde (LGPD, arts. 11 e 14): só equipe gestora, secretaria e professor da educação especial da escola.
-- Nada é apagado: os textos do PEI antigo são copiados para os campos correspondentes do novo.

alter table public.alunos_pei add column if not exists semestre int not null default 1 check (semestre in (1, 2));
alter table public.alunos_pei add column if not exists dados jsonb not null default '{}';
alter table public.alunos_pei add column if not exists status text not null default 'rascunho' check (status in ('rascunho', 'enviado', 'devolvido', 'aprovado'));
alter table public.alunos_pei add column if not exists observacao_pedagogo text;
alter table public.alunos_pei drop constraint if exists alunos_pei_pkey;
alter table public.alunos_pei add constraint alunos_pei_pkey primary key (aluno_id, ano_letivo, semestre);
update public.alunos_pei set dados = jsonb_strip_nulls(jsonb_build_object(
  'condicao', nullif(publico_alvo, ''), 'potencialidades', nullif(potencialidades, ''), 'barreiras', nullif(necessidades, ''), 'objetivos', nullif(objetivos, ''),
  'metodologias', nullif(concat_ws(E'\n', nullif(adaptacoes, ''), 'Plano do AEE: ' || nullif(plano_aee, '')), ''),
  'acess_desc', nullif(recursos, ''), 'avaliacao_periodo', nullif(avaliacao, ''))) where dados = '{}';

create table if not exists public.pei_historico (
  id bigint generated always as identity primary key,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  ano_letivo int not null, semestre int not null,
  acao text not null check (acao in ('rascunho', 'enviado', 'devolvido', 'aprovado')),
  observacao text, perfil_id uuid references public.perfis(id) on delete set null,
  em timestamptz not null default now()
);
create index if not exists pei_historico_aluno on public.pei_historico (aluno_id, ano_letivo, semestre, em);
alter table public.pei_historico enable row level security;  -- sem política: só as funções abaixo leem e gravam
revoke all on public.pei_historico from anon, authenticated;

-- Professor da educação especial (sala de recursos) lotado na escola da turma
create or replace function public.educacao_especial_da(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from turmas t join lotacoes l on l.escola_id = t.escola_id and l.cargo = 'professor_sala_recursos' and l.perfil_id = auth.uid()
                  join escola_cargos c on c.escola_id = l.escola_id and c.codigo = l.cargo and c.ativo
                 where t.id = p_turma and t.dono_id is null)
$$;
create or replace function public.pei_familia(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select gere_turma(p_turma) or educacao_especial_da(p_turma)
      or exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null and tem_nivel(t.escola_id, array['secretaria']))
$$;
create or replace function public.pei_restritos() returns text[] language sql immutable set search_path = public as $$
  select array['mae', 'pai', 'responsavel', 'telefone', 'celular', 'endereco', 'quem_leva',
               'medicamentos', 'medicamentos_nomes', 'alimentacao', 'alimentacao_desc', 'terapia', 'terapia_profissionais', 'caee', 'caee_outro']
$$;

-- O que o cadastro já sabe: preenche o PEI sozinho
create or replace function public.pei_cadastro(p_aluno uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'nome', a.nome, 'nascimento', coalesce(e.data_nascimento, a.nascimento), 'turma', t.nome, 'turno', t.turno, 'escola', s.nome,
    'condicao', nullif(array_to_string(e.deficiencia_tipos, ', '), ''),
    'professor_especializado', (select string_agg(p.nome, ', ' order by p.nome) from lotacoes l join perfis p on p.id = l.perfil_id where l.escola_id = s.id and l.cargo = 'professor_sala_recursos'),
    'pedagogo', (select nome from perfis where id = t.pedagogo_id),
    'diretor', (select string_agg(p.nome, ', ' order by p.nome) from lotacoes l join perfis p on p.id = l.perfil_id where l.escola_id = s.id and l.cargo = 'diretor'),
    'mae', nullif(e.filiacao_1, ''), 'pai', nullif(e.filiacao_2, ''), 'responsavel', nullif(concat_ws(' - ', nullif(e.responsavel_nome, ''), nullif(e.responsavel_parentesco, '')), ''),
    'telefone', nullif(e.telefone_1, ''), 'celular', nullif(e.telefone_2, ''),
    'endereco', nullif(concat_ws(', ', nullif(e.logradouro, ''), nullif(e.numero, ''), nullif(e.complemento, ''), nullif(e.bairro, ''), case when e.logradouro is not null then nullif(e.municipio, '') end), '')))
  from alunos a join turmas t on t.id = a.turma_id join escolas s on s.id = t.escola_id left join estudantes e on e.id = a.estudante_id
  where a.id = p_aluno
$$;
revoke execute on function public.educacao_especial_da(uuid), public.pei_familia(uuid), public.pei_restritos(), public.pei_cadastro(uuid) from public, anon, authenticated;

drop function if exists public.abrir_educacao_especial(uuid, int);
create or replace function public.abrir_educacao_especial(p_aluno uuid, p_ano int, p_semestre int default 1) returns jsonb language plpgsql security definer set search_path = public as $$
declare tu uuid; l jsonb; p jsonb; c jsonb; h jsonb; fam boolean; gestor boolean;
begin
  select turma_id into tu from alunos where id = p_aluno;
  if tu is null or not (le_diario(tu) or educacao_especial_da(tu)) then raise exception 'Você não tem acesso a este aluno.'; end if;
  gestor := gere_turma(tu); fam := pei_familia(tu); c := pei_cadastro(p_aluno);
  select jsonb_build_object('dados', x.dados, 'status', x.status, 'observacao_pedagogo', x.observacao_pedagogo, 'atualizado_em', x.atualizado_em)
    into p from alunos_pei x where x.aluno_id = p_aluno and x.ano_letivo = p_ano and x.semestre = p_semestre;
  if not fam then c := c - pei_restritos(); if p is not null then p := jsonb_set(p, '{dados}', (p->'dados') - pei_restritos()); end if; end if;
  if gestor then select to_jsonb(x) into l from alunos_laudos x where x.aluno_id = p_aluno; end if;
  select coalesce(jsonb_agg(jsonb_build_object('acao', x.acao, 'observacao', x.observacao, 'em', x.em, 'nome', pf.nome) order by x.em), '[]') into h
    from pei_historico x left join perfis pf on pf.id = x.perfil_id where x.aluno_id = p_aluno and x.ano_letivo = p_ano and x.semestre = p_semestre;
  insert into acessos_sensiveis (aluno_id, perfil_id, tipo)
  select p_aluno, auth.uid(), k from unnest(array[case when l is not null then 'laudo' end, 'pei']) k
   where k is not null and not exists (select 1 from acessos_sensiveis a where a.aluno_id = p_aluno and a.perfil_id = auth.uid() and a.tipo = k and a.em > now() - interval '10 minutes');
  return jsonb_build_object('laudo', l, 'pei', p, 'cadastro', c, 'historico', h, 'familia', fam, 'gestor', gestor);
end $$;

-- Grava só os campos alterados: duas pessoas podem preencher seções diferentes sem uma apagar o texto da outra.
-- Enviado: só a equipe gestora altera. Aprovado: só o fechamento do período (seções 12 a 14 e data de revisão).
drop function if exists public.salvar_pei(uuid, int, jsonb);
create or replace function public.salvar_pei(p_aluno uuid, p_ano int, p_semestre int, p_campos jsonb) returns void language plpgsql security definer set search_path = public as $$
declare tu uuid; st text; fim text[] := array['avaliacao_periodo', 'devolutivas', 'proximos_objetivos', 'data_revisao'];
begin
  select turma_id into tu from alunos where id = p_aluno;
  if tu is null or not (le_diario(tu) or educacao_especial_da(tu)) then raise exception 'Você não tem acesso a este aluno.'; end if;
  if jsonb_typeof(p_campos) is distinct from 'object' then raise exception 'Conteúdo inválido.'; end if;
  if not pei_familia(tu) and p_campos ?| pei_restritos() then raise exception 'Dados familiares e de saúde: só a equipe gestora, a secretaria e a educação especial registram.'; end if;
  select status into st from alunos_pei where aluno_id = p_aluno and ano_letivo = p_ano and semestre = p_semestre for update;
  if st = 'enviado' and not gere_turma(tu) then raise exception 'O PEI está com o pedagogo. Aguarde a aprovação ou a devolução.'; end if;
  if st = 'aprovado' and p_campos - fim <> '{}' then raise exception 'O PEI está aprovado. Para mudar outras seções, o pedagogo precisa devolver para ajustes.'; end if;
  insert into alunos_pei (aluno_id, ano_letivo, semestre, dados, atualizado_por, atualizado_em) values (p_aluno, p_ano, p_semestre, p_campos, auth.uid(), now())
  on conflict (aluno_id, ano_letivo, semestre) do update set dados = alunos_pei.dados || excluded.dados, atualizado_por = excluded.atualizado_por, atualizado_em = excluded.atualizado_em;
  if st is null then insert into pei_historico (aluno_id, ano_letivo, semestre, acao, perfil_id) values (p_aluno, p_ano, p_semestre, 'rascunho', auth.uid()); end if;
end $$;

create or replace function public.mudar_status_pei(p_aluno uuid, p_ano int, p_semestre int, p_status text, p_observacao text default null) returns void language plpgsql security definer set search_path = public as $$
declare tu uuid; st text;
begin
  select turma_id into tu from alunos where id = p_aluno;
  if tu is null or not (le_diario(tu) or educacao_especial_da(tu)) then raise exception 'Você não tem acesso a este aluno.'; end if;
  select status into st from alunos_pei where aluno_id = p_aluno and ano_letivo = p_ano and semestre = p_semestre for update;
  if st is null then raise exception 'Preencha o PEI antes.'; end if;
  if p_status = 'enviado' then
    if st not in ('rascunho', 'devolvido') then raise exception 'Este PEI já foi enviado.'; end if;
  elsif p_status in ('aprovado', 'devolvido') then
    if not gere_turma(tu) then raise exception 'Só o pedagogo ou a direção aprova ou devolve o PEI.'; end if;
    if p_status = 'aprovado' and st <> 'enviado' then raise exception 'Só um PEI enviado pode ser aprovado.'; end if;
    if p_status = 'devolvido' and st not in ('enviado', 'aprovado') then raise exception 'Este PEI ainda não foi enviado.'; end if;
    if p_status = 'devolvido' and coalesce(trim(p_observacao), '') = '' then raise exception 'Escreva as observações de ajuste antes de devolver.'; end if;
  else raise exception 'Situação inválida.'; end if;
  -- No envio, guarda no PEI o que veio do cadastro, sem mudar o que já foi escrito
  update alunos_pei set status = p_status, atualizado_por = auth.uid(), atualizado_em = now(),
    observacao_pedagogo = case when p_status = 'enviado' then observacao_pedagogo else p_observacao end,
    dados = case when p_status = 'enviado' then pei_cadastro(p_aluno) || dados else dados end
   where aluno_id = p_aluno and ano_letivo = p_ano and semestre = p_semestre;
  insert into pei_historico (aluno_id, ano_letivo, semestre, acao, observacao, perfil_id)
  values (p_aluno, p_ano, p_semestre, p_status, case when p_status <> 'enviado' then nullif(trim(p_observacao), '') end, auth.uid());
end $$;

-- Turmas em que a pessoa trabalha com PEI (inclui o professor da sala de recursos, que não tem vínculo com a turma)
create or replace function public.pei_turmas(p_ano int) returns table (id uuid, nome text, serie text, turno text, pedagogo_id uuid, escola_id uuid, escola text, aguardando int) language sql stable security definer set search_path = public as $$
  select t.id, t.nome, t.serie, t.turno, t.pedagogo_id, t.escola_id, s.nome,
         (select count(*)::int from alunos a join alunos_pei x on x.aluno_id = a.id and x.ano_letivo = p_ano and x.status = 'enviado' where a.turma_id = t.id and a.ativo)
    from turmas t join escolas s on s.id = t.escola_id
   where t.dono_id is null and t.ano_letivo = p_ano and t.liberada and (le_diario(t.id) or educacao_especial_da(t.id)) order by t.nome
$$;
create or replace function public.pei_alunos(p_turma uuid, p_ano int) returns table (id uuid, numero int, nome text, sem1 text, sem2 text) language plpgsql stable security definer set search_path = public as $$
begin
  if not (le_diario(p_turma) or educacao_especial_da(p_turma)) then raise exception 'Você não tem acesso a esta turma.'; end if;
  return query select a.id, a.numero::int, a.nome,
      (select x.status from alunos_pei x where x.aluno_id = a.id and x.ano_letivo = p_ano and x.semestre = 1),
      (select x.status from alunos_pei x where x.aluno_id = a.id and x.ano_letivo = p_ano and x.semestre = 2)
    from alunos a where a.turma_id = p_turma and a.ativo order by a.numero;
end $$;
revoke execute on function public.abrir_educacao_especial(uuid, int, int), public.salvar_pei(uuid, int, int, jsonb), public.mudar_status_pei(uuid, int, int, text, text), public.pei_turmas(int), public.pei_alunos(uuid, int) from public, anon;
grant execute on function public.abrir_educacao_especial(uuid, int, int), public.salvar_pei(uuid, int, int, jsonb), public.mudar_status_pei(uuid, int, int, text, text), public.pei_turmas(int), public.pei_alunos(uuid, int) to authenticated;
select 'ok' resultado;
