-- DUCAI 0088 (pedido do usuário, 21/12/2026: executar as melhorias do relatório antes do piloto).
-- 1) Data simulada: só em turma de TESTE, para testar chamada e trava do diário antes do início das aulas.
-- 2) Laudos e PEI: a leitura passa por função que registra quem abriu (LGPD, arts. 11, 14, 37 e 46).
-- 3) Indicadores do piloto e uso do espaço do banco.

-- 1) Data simulada -------------------------------------------------------------------------------------------
alter table public.turmas add column if not exists data_simulada date;
alter table public.turmas drop constraint if exists turmas_data_simulada_teste;
alter table public.turmas add constraint turmas_data_simulada_teste check (data_simulada is null or nome ilike '%teste%');

create or replace function public.hoje_turma(p_turma uuid) returns date language sql stable security definer set search_path = public as $$
  select coalesce((select data_simulada from turmas where id = p_turma), hoje_br())
$$;
revoke execute on function public.hoje_turma(uuid) from public;
grant execute on function public.hoje_turma(uuid) to authenticated;

create or replace function public.diario_travado(p_turma uuid, p_comp uuid, p_ano int, p_tri int) returns boolean language sql stable security definer set search_path = public as $$
  with t as (select * from trimestres where rede_id = rede_da_turma(p_turma) and ano_letivo = p_ano and numero = p_tri),
       f as (select estado from diario_fechamentos where turma_id = p_turma and componente_id = p_comp and ano_letivo = p_ano and trimestre = p_tri)
  select case
    when (select trava from t) = 'bloqueado' then true
    when (select estado from f) = 'conferido' then true
    when (select estado from f) = 'desbloqueado' or (select trava from t) = 'liberado' then false
    else coalesce((select hoje_turma(p_turma) > t.fim + coalesce(r.dias_encerramento, 7) from t join redes r on r.id = t.rede_id), false)
  end
$$;

create or replace function public.diario_aula_regras() returns trigger language plpgsql security definer set search_path = public as $$
declare r record; rede uuid; tri int; ev text;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  rede := rede_da_turma(r.turma_id);
  if tg_op <> 'DELETE' then
    if new.data > hoje_turma(new.turma_id) then raise exception 'A aula só pode ser registrada no dia ou depois dele.'; end if;
    if rede is not null then
      tri := tri_da_data(new.turma_id, new.data);
      if tri is null then raise exception 'A data % está fora dos trimestres do calendário escolar.', to_char(new.data, 'DD/MM/YYYY'); end if;
      select titulo into ev from calendario_eventos where rede_id = rede and new.data between inicio and fim
        and tipo in ('feriado', 'recesso', 'ferias', 'planejamento', 'conselho', 'recuperacao', 'reuniao') limit 1;
      if ev is not null then raise exception 'Dia sem aula no calendário escolar: %.', ev; end if;
      if extract(isodow from new.data) in (6, 7) and not exists (select 1 from calendario_eventos where rede_id = rede and new.data between inicio and fim and tipo in ('marco', 'avaliacao', 'outro')) then
        raise exception 'Sábado ou domingo só conta se for dia letivo no calendário escolar.'; end if;
    end if;
  end if;
  if rede is not null then
    tri := tri_da_data(r.turma_id, r.data);
    if tri is not null and diario_travado(r.turma_id, r.componente_id, extract(year from r.data)::int, tri) then
      raise exception 'O diário do %º trimestre está fechado. Peça ao pedagogo para desbloquear.', tri; end if;
  end if;
  return r;
end $$;

-- 2) Laudos e PEI: leitura registrada ------------------------------------------------------------------------
create table if not exists public.acessos_sensiveis (
  id bigint generated always as identity primary key,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  perfil_id uuid references public.perfis(id) on delete set null,
  tipo text not null check (tipo in ('laudo', 'pei')),
  em timestamptz not null default now()
);
create index if not exists acessos_sensiveis_aluno on public.acessos_sensiveis (aluno_id, em desc);
alter table public.acessos_sensiveis enable row level security;
drop policy if exists acessos_gestor on public.acessos_sensiveis;
create policy acessos_gestor on public.acessos_sensiveis for select to authenticated using (exists (select 1 from alunos a where a.id = aluno_id and gere_turma(a.turma_id)));
revoke all on public.acessos_sensiveis from anon, authenticated;
grant select on public.acessos_sensiveis to authenticated;  -- só leitura: ninguém altera nem apaga o registro

-- Um registro por pessoa, aluno e tipo a cada 10 minutos (evita repetição ao trocar de tela)
create or replace function public.abrir_educacao_especial(p_aluno uuid, p_ano int) returns jsonb language plpgsql security definer set search_path = public as $$
declare tu uuid; l jsonb; p jsonb;
begin
  select turma_id into tu from alunos where id = p_aluno;
  if tu is null or not le_diario(tu) then raise exception 'Você não tem acesso a este aluno.'; end if;
  select to_jsonb(x) into p from alunos_pei x where x.aluno_id = p_aluno and x.ano_letivo = p_ano;
  if gere_turma(tu) then select to_jsonb(x) into l from alunos_laudos x where x.aluno_id = p_aluno; end if;
  insert into acessos_sensiveis (aluno_id, perfil_id, tipo)
  select p_aluno, auth.uid(), k from unnest(array[case when l is not null then 'laudo' end, case when p is not null then 'pei' end]) k
   where k is not null and not exists (select 1 from acessos_sensiveis a where a.aluno_id = p_aluno and a.perfil_id = auth.uid() and a.tipo = k and a.em > now() - interval '10 minutes');
  return jsonb_build_object('laudo', l, 'pei', p);
end $$;

create or replace function public.salvar_laudo(p_aluno uuid, p jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from alunos a where a.id = p_aluno and gere_turma(a.turma_id)) then raise exception 'Só a equipe gestora registra o laudo.'; end if;
  insert into alunos_laudos (aluno_id, descricao, data_laudo, profissional, observacao, atualizado_por, atualizado_em)
  values (p_aluno, p->>'descricao', nullif(p->>'data_laudo', '')::date, p->>'profissional', p->>'observacao', auth.uid(), now())
  on conflict (aluno_id) do update set descricao = excluded.descricao, data_laudo = excluded.data_laudo, profissional = excluded.profissional,
    observacao = excluded.observacao, atualizado_por = excluded.atualizado_por, atualizado_em = excluded.atualizado_em;
end $$;

create or replace function public.salvar_pei(p_aluno uuid, p_ano int, p jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from alunos a where a.id = p_aluno and le_diario(a.turma_id)) then raise exception 'Você não tem acesso a este aluno.'; end if;
  insert into alunos_pei (aluno_id, ano_letivo, publico_alvo, potencialidades, necessidades, objetivos, adaptacoes, recursos, plano_aee, avaliacao, atualizado_por, atualizado_em)
  values (p_aluno, p_ano, p->>'publico_alvo', p->>'potencialidades', p->>'necessidades', p->>'objetivos', p->>'adaptacoes', p->>'recursos', p->>'plano_aee', p->>'avaliacao', auth.uid(), now())
  on conflict (aluno_id, ano_letivo) do update set publico_alvo = excluded.publico_alvo, potencialidades = excluded.potencialidades, necessidades = excluded.necessidades,
    objetivos = excluded.objetivos, adaptacoes = excluded.adaptacoes, recursos = excluded.recursos, plano_aee = excluded.plano_aee, avaliacao = excluded.avaliacao,
    atualizado_por = excluded.atualizado_por, atualizado_em = excluded.atualizado_em;
end $$;
revoke execute on function public.abrir_educacao_especial(uuid, int), public.salvar_laudo(uuid, jsonb), public.salvar_pei(uuid, int, jsonb) from public;
grant execute on function public.abrir_educacao_especial(uuid, int), public.salvar_laudo(uuid, jsonb), public.salvar_pei(uuid, int, jsonb) to authenticated;
-- Sem leitura direta do conteúdo: só a lista de quem tem PEI (sem o texto) continua disponível
revoke all on public.alunos_laudos, public.alunos_pei from authenticated;
grant select (aluno_id, ano_letivo) on public.alunos_pei to authenticated;

-- 3) Indicadores do piloto -----------------------------------------------------------------------------------
alter table public.diario_aulas add column if not exists criado_em timestamptz not null default now();

create or replace function public.indicadores_piloto(p_escola uuid, p_ano int) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not cuida_escola(p_escola) then raise exception 'Sem acesso a esta escola.'; end if;
  with tu as (select id, turno from turmas where escola_id = p_escola and ano_letivo = p_ano and dono_id is null and nome not ilike '%teste%'),
  pl as (select p.enviado_em, a.prazo_entrega from planos_trimestrais p join tu on tu.id = p.turma_id
           left join aberturas_trimestre a on a.escola_id = p_escola and a.ano_letivo = p_ano and a.trimestre = p.trimestre and a.turno = coalesce(tu.turno, 'Matutino')
          where p.ano_letivo = p_ano),
  ch as (select d.data, (d.criado_em at time zone 'America/Sao_Paulo')::date reg from diario_aulas d join tu on tu.id = d.turma_id)
  select jsonb_build_object(
    'planos_com_prazo', (select count(*) from pl where prazo_entrega is not null),
    'planos_no_prazo', (select count(*) from pl where prazo_entrega is not null and (enviado_em at time zone 'America/Sao_Paulo')::date <= prazo_entrega),
    'chamadas', (select count(*) from ch), 'chamadas_no_dia', (select count(*) from ch where reg = data),
    'professores', (select count(distinct v.professor_id) from vinculos v join tu on tu.id = v.turma_id),
    'professores_ativos', (select count(distinct v.professor_id) from vinculos v join tu on tu.id = v.turma_id
        where exists (select 1 from diario_aulas d where d.turma_id = v.turma_id and d.componente_id = v.componente_id and d.data > hoje_br() - 14)
           or exists (select 1 from planos_semanais s where s.professor_id = v.professor_id and s.turma_id = v.turma_id and s.atualizado_em > now() - interval '14 days'))
  ) into r;
  return r;
end $$;
revoke execute on function public.indicadores_piloto(uuid, int) from public;
grant execute on function public.indicadores_piloto(uuid, int) to authenticated;

create or replace function public.uso_banco() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só a administração vê o uso do banco.'; end if;
  return jsonb_build_object('bytes', pg_database_size(current_database()), 'limite', 500 * 1024 * 1024::bigint, 'alunos', (select count(*) from alunos where ativo));
end $$;
revoke execute on function public.uso_banco() from public;
grant execute on function public.uso_banco() to authenticated;

-- Estrutura da escola: todos da escola consultam (regra da rede). Quem não gere vê só o nome e o cargo.
create or replace function public.pessoas_da_escola(p_escola uuid)
returns table (id uuid, nome text, email text, papel text, cpf_ok boolean, confirmado boolean, solicitou text, cargos text[]) language plpgsql security definer set search_path = public as $$
declare completo boolean := gere_estrutura(p_escola) or eh_pedagogo_da(p_escola);
begin
  if not completo and not exists (select 1 from perfis p where p.id = auth.uid() and p.papel <> 'pendente' and p.escola_id = p_escola)
     and not exists (select 1 from lotacoes l where l.perfil_id = auth.uid() and l.escola_id = p_escola) then raise exception 'Sem acesso.'; end if;
  if not completo then
    return query select p.id, p.nome, null::text, 'professor'::text, true, true, null::text, array_agg(l.cargo)
      from perfis p join lotacoes l on l.perfil_id = p.id and l.escola_id = p_escola group by p.id, p.nome order by p.nome;
    return;
  end if;
  return query select p.id, p.nome, p.email, p.papel::text, p.cpf_hash is not null, u.email_confirmed_at is not null, p.funcao_solicitada::text,
    coalesce((select array_agg(l.cargo) from lotacoes l where l.perfil_id = p.id and l.escola_id = p_escola), '{}')
  from perfis p join auth.users u on u.id = p.id
  where p.escola_id = p_escola or p.escola_solicitada = p_escola or exists (select 1 from lotacoes l where l.perfil_id = p.id and l.escola_id = p_escola)
  order by p.nome;
end $$;
