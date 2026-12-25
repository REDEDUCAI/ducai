-- Agendamento de espaços da escola (pedido do usuário, 25/12/2026): Laboratório de Informática, Biblioteca,
-- Auditório e Laboratório de Ciências. O professor solicita; o Pedagogo Supervisor da turma autoriza.
-- Um agendamento por dia em cada espaço (pedido pendente ou aprovado reserva a data).
-- Os nomes ficam gravados no registro: o histórico não some se o profissional sair.
create table public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id) on delete cascade,
  espaco text not null check (espaco in ('informatica', 'biblioteca', 'auditorio', 'ciencias')),
  data date not null,
  inicio time, fim time,
  atividade text not null check (length(atividade) between 1 and 500),
  turma_id uuid references public.turmas(id) on delete set null,
  turma_nome text not null,
  professor_id uuid references public.perfis(id) on delete set null,
  professor_nome text not null,
  situacao text not null default 'pendente' check (situacao in ('pendente', 'aprovado', 'recusado', 'cancelado')),
  decidido_por uuid references public.perfis(id) on delete set null,
  decidido_nome text, decidido_em timestamptz, motivo text check (length(motivo) <= 500),
  criado_em timestamptz not null default now(),
  check ((inicio is null) = (fim is null) and fim > inicio)
);
create unique index agendamentos_um_por_dia on public.agendamentos (escola_id, espaco, data) where situacao in ('pendente', 'aprovado');
create index agendamentos_escola_data on public.agendamentos (escola_id, data);

alter table public.compromissos add column if not exists agendamento_id uuid references public.agendamentos(id) on delete set null;

-- Quem decide: o Pedagogo Supervisor da turma (ou a equipe pedagógica da rede na escola); sem supervisor, qualquer pedagogo da escola
create function public.decide_agendamento(p_escola uuid, p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select eh_admin() or coalesce((
    select t.pedagogo_id = auth.uid() or nivel_rede(p_escola) is not null or (t.pedagogo_id is null and eh_pedagogo_da(p_escola))
    from (select 1) x left join turmas t on t.id = p_turma), false)
$$;

-- Pedagogo vê todos os agendamentos da escola; o professor, só os dele. Gravação apenas pelas funções abaixo.
create function public.ve_agendamentos(p_escola uuid) returns boolean language sql stable security definer set search_path = public as $$
  select eh_admin() or eh_pedagogo_da(p_escola) or tem_nivel(p_escola, array['gestao', 'pedagogico'])
$$;
alter table public.agendamentos enable row level security;
create policy agendamentos_ver on public.agendamentos for select to authenticated using (professor_id = auth.uid() or ve_agendamentos(escola_id));
revoke all on public.agendamentos from anon, authenticated;
grant select on public.agendamentos to authenticated;

-- Planilha da semana em uma consulta só. Reserva de outra pessoa chega ao professor apenas como "ocupado" (sem id, nome ou detalhes).
create function public.agenda_espacos(p_escola uuid, p_de date, p_ate date) returns setof public.agendamentos
language sql stable security definer set search_path = public as $$
  select a.* from agendamentos a where a.escola_id = p_escola and a.data between p_de and p_ate and (a.professor_id = auth.uid() or ve_agendamentos(p_escola))
  union all
  select (jsonb_populate_record(null::agendamentos, jsonb_build_object('espaco', a.espaco, 'data', a.data, 'situacao', 'ocupado'))).*
  from agendamentos a where a.escola_id = p_escola and a.data between p_de and p_ate and a.situacao in ('pendente', 'aprovado')
    and a.professor_id is distinct from auth.uid() and not ve_agendamentos(p_escola)
    and ((minha_escola() = p_escola and coalesce(foco_rede(), p_escola) = p_escola and meu_papel() <> 'pendente')
      or exists (select 1 from vinculos v join turmas t on t.id = v.turma_id where v.professor_id = auth.uid() and t.escola_id = p_escola and t.dono_id is null))
$$;

create function public.solicitar_agendamento(p_turma uuid, p_espaco text, p_data date, p_atividade text, p_inicio time default null, p_fim time default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare t turmas; novo uuid;
begin
  select * into t from turmas where id = p_turma and dono_id is null;
  if t.id is null or not exists (select 1 from vinculos where turma_id = p_turma and professor_id = auth.uid()) then
    raise exception 'Escolha uma turma em que você leciona.'; end if;
  if p_data is null or p_data < hoje_br() then raise exception 'Escolha uma data a partir de hoje.'; end if;
  if (p_inicio is null) <> (p_fim is null) or p_fim <= p_inicio then raise exception 'Informe o início e o fim; o fim deve ser depois do início.'; end if;
  insert into agendamentos (escola_id, espaco, data, inicio, fim, atividade, turma_id, turma_nome, professor_id, professor_nome)
  select t.escola_id, p_espaco, p_data, p_inicio, p_fim, trim(p_atividade), t.id, t.nome, p.id, coalesce(nullif(p.nome, ''), p.email)
  from perfis p where p.id = auth.uid() returning id into novo;
  return novo;
exception when unique_violation then raise exception 'Esse espaço já está reservado nesse dia. Escolha outra data.';
end $$;

-- Aprovado: entra no Planner do professor e no do Pedagogo Supervisor (ou de quem aprovou, se a turma não tem supervisor)
create function public.decidir_agendamento(p_id uuid, p_aprovar boolean, p_motivo text default null) returns void
language plpgsql security definer set search_path = public as $$
declare a agendamentos; ped uuid; local_nome text;
begin
  select * into a from agendamentos where id = p_id for update;
  if a.id is null or not decide_agendamento(a.escola_id, a.turma_id) then raise exception 'Só o Pedagogo Supervisor da turma decide este agendamento.'; end if;
  if a.situacao <> 'pendente' then raise exception 'Este pedido já foi decidido ou cancelado.'; end if;
  update agendamentos set situacao = case when p_aprovar then 'aprovado' else 'recusado' end, decidido_por = auth.uid(),
    decidido_nome = (select coalesce(nullif(p.nome, ''), p.email) from perfis p where p.id = auth.uid()), decidido_em = now(), motivo = nullif(trim(p_motivo), '')
  where id = p_id;
  if not p_aprovar then return; end if;
  select pedagogo_id into ped from turmas where id = a.turma_id;
  local_nome := case a.espaco when 'informatica' then 'Laboratório de Informática' when 'biblioteca' then 'Biblioteca' when 'auditorio' then 'Auditório' else 'Laboratório de Ciências' end;
  insert into compromissos (perfil_id, escola_id, agendamento_id, titulo, descricao, inicio, fim, dia_inteiro, prioridade)
  select d.id, a.escola_id, a.id, left('📍 ' || local_nome || ' · ' || a.turma_nome, 200), a.atividade || ' · Professor(a): ' || a.professor_nome,
    (a.data + coalesce(a.inicio, time '00:00')) at time zone 'America/Sao_Paulo',
    (a.data + coalesce(a.fim, time '23:59')) at time zone 'America/Sao_Paulo', a.inicio is null, 'media'
  from perfis d where d.id in (a.professor_id, coalesce(ped, auth.uid()));
end $$;

-- Cancelar libera a data. O registro continua no histórico e o compromisso do Planner fica como cancelado.
create function public.cancelar_agendamento(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare a agendamentos;
begin
  select * into a from agendamentos where id = p_id for update;
  if a.id is null or not coalesce(a.professor_id = auth.uid() or decide_agendamento(a.escola_id, a.turma_id), false) then raise exception 'Você não pode cancelar este agendamento.'; end if;
  if a.situacao not in ('pendente', 'aprovado') then raise exception 'Este pedido já foi recusado ou cancelado.'; end if;
  update agendamentos set situacao = 'cancelado' where id = p_id;
  update compromissos set situacao = 'cancelado' where agendamento_id = p_id;
end $$;

revoke execute on function public.decide_agendamento(uuid, uuid), public.ve_agendamentos(uuid), public.agenda_espacos(uuid, date, date), public.solicitar_agendamento(uuid, text, date, text, time, time),
  public.decidir_agendamento(uuid, boolean, text), public.cancelar_agendamento(uuid) from public, anon;
grant execute on function public.ve_agendamentos(uuid), public.agenda_espacos(uuid, date, date), public.solicitar_agendamento(uuid, text, date, text, time, time),
  public.decidir_agendamento(uuid, boolean, text), public.cancelar_agendamento(uuid) to authenticated;
