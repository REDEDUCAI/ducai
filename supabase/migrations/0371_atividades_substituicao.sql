-- Atividades de substituição (pedido do usuário, 25/12/2026): 3 por disciplina e ano, para o caso de ausência do professor.
-- Na rede o professor envia ao pedagogo; na Conta Pessoal só guarda e imprime. Nada é apagado: o nome fica gravado no registro.
create table public.atividades_substituicao (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id),
  turma_id uuid references public.turmas(id) on delete set null, -- turma de referência: define o pedagogo supervisor
  componente_id uuid not null references public.componentes(id),
  serie int not null,
  ano_letivo int not null,
  numero int not null check (numero between 1 and 3),
  pessoal boolean not null default false,
  professor_id uuid default auth.uid() references public.perfis(id) on delete set null,
  professor_nome text not null default '',
  titulo text not null default '' check (length(titulo) <= 200),
  habilidade text not null default '' check (length(habilidade) <= 30),
  orientacoes text not null default '' check (length(orientacoes) <= 3000),
  atividade text not null default '' check (length(atividade) <= 8000),
  gabarito text not null default '' check (length(gabarito) <= 3000),
  status text not null default 'rascunho' check (status in ('rascunho', 'enviado', 'devolvido', 'aprovado')),
  observacao text check (length(observacao) <= 1000),
  decidido_nome text, decidido_em timestamptz, enviado_em timestamptz,
  atualizado_em timestamptz not null default now()
);
create unique index atividades_substituicao_uma on public.atividades_substituicao (professor_id, escola_id, componente_id, serie, ano_letivo, numero, pessoal);
create index atividades_substituicao_escola on public.atividades_substituicao (escola_id, ano_letivo);

alter table public.atividades_substituicao enable row level security;
-- Autor vê as suas; a equipe pedagógica vê as da rede que já foram enviadas alguma vez
create policy as_ver on public.atividades_substituicao for select to authenticated
  using (professor_id = auth.uid() or (not pessoal and enviado_em is not null and ve_agendamentos(escola_id)));
create policy as_criar on public.atividades_substituicao for insert to authenticated with check (
  professor_id = auth.uid() and status in ('rascunho', 'enviado') and observacao is null and decidido_nome is null
  and exists (select 1 from vinculos v join turmas t on t.id = v.turma_id
    where v.professor_id = auth.uid() and v.componente_id = atividades_substituicao.componente_id and t.id = atividades_substituicao.turma_id
      and t.escola_id = atividades_substituicao.escola_id and (t.dono_id is not null) = atividades_substituicao.pessoal));
create policy as_editar on public.atividades_substituicao for update to authenticated
  using (professor_id = auth.uid()) with check (professor_id = auth.uid() and status in ('rascunho', 'enviado'));
revoke all on public.atividades_substituicao from anon, authenticated;
grant select on public.atividades_substituicao to authenticated;
grant insert (escola_id, turma_id, componente_id, serie, ano_letivo, numero, pessoal, professor_nome, titulo, habilidade, orientacoes, atividade, gabarito, status, enviado_em, atualizado_em)
  on public.atividades_substituicao to authenticated;
grant update (titulo, habilidade, orientacoes, atividade, gabarito, status, enviado_em, atualizado_em) on public.atividades_substituicao to authenticated;

-- Aprovar ou devolver: a mesma regra dos agendamentos (supervisor da turma; sem supervisor, qualquer pedagogo da escola)
create function public.decidir_substituicao(p_id uuid, p_aprovar boolean, p_observacao text default null) returns void
language plpgsql security definer set search_path = public as $$
declare a atividades_substituicao;
begin
  select * into a from atividades_substituicao where id = p_id for update;
  if a.id is null or a.pessoal or not decide_agendamento(a.escola_id, a.turma_id) then raise exception 'Só o Pedagogo Supervisor da turma decide esta atividade.'; end if;
  if a.status <> 'enviado' and not (a.status = 'aprovado' and not p_aprovar) then raise exception 'Esta atividade não está aguardando análise.'; end if;
  if not p_aprovar and coalesce(trim(p_observacao), '') = '' then raise exception 'Escreva o que precisa ser ajustado.'; end if;
  update atividades_substituicao set status = case when p_aprovar then 'aprovado' else 'devolvido' end, observacao = nullif(trim(p_observacao), ''),
    decidido_nome = (select coalesce(nullif(nome, ''), email) from perfis where id = auth.uid()), decidido_em = now()
  where id = p_id;
end $$;
revoke execute on function public.decidir_substituicao(uuid, boolean, text) from public, anon;
grant execute on function public.decidir_substituicao(uuid, boolean, text) to authenticated;

-- Exclusão da própria conta: leva junto só o que era da Conta Pessoal; o que é da rede permanece
create function public.apagar_substituicao_pessoal() returns trigger language plpgsql security definer set search_path = public as $$
begin delete from atividades_substituicao where professor_id = old.id and pessoal; return old; end $$;
create trigger apagar_substituicao_pessoal before delete on public.perfis for each row execute function public.apagar_substituicao_pessoal();
