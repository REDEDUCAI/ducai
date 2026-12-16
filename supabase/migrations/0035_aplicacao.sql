-- Registro da aplicação das aulas (ciclo semanal: previsto na semana N, acompanhamento na semana N+1)
create table if not exists public.aplicacoes (
  plano_semanal_id uuid primary key references public.planos_semanais(id) on delete cascade,
  situacao text not null check (situacao in ('aplicado', 'parcial', 'nao_aplicado')),
  aulas_dadas int, evidencias text[] not null default '{}',
  motivo_origem text check (motivo_origem in ('escola', 'sala')), motivo text, replanejamento text, pei text,
  registrado_por uuid references public.perfis(id), registrado_em timestamptz,
  devolutiva text, devolutiva_por uuid references public.perfis(id), devolutiva_em timestamptz);
alter table public.aplicacoes enable row level security;
create or replace function public.pode_aplicacao(p_plano uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from planos_semanais p where p.id = p_plano and (p.professor_id = auth.uid() or gere_turma(p.turma_id)))
$$;
drop policy if exists aplicacoes_todas on public.aplicacoes;
create policy aplicacoes_todas on public.aplicacoes for all to authenticated using (public.pode_aplicacao(plano_semanal_id)) with check (public.pode_aplicacao(plano_semanal_id));
grant select, insert, update, delete on public.aplicacoes to authenticated;
create or replace function public.carimbar_aplicacao() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' or new.situacao is distinct from old.situacao or new.evidencias is distinct from old.evidencias or new.motivo is distinct from old.motivo
     or new.replanejamento is distinct from old.replanejamento or new.aulas_dadas is distinct from old.aulas_dadas or new.pei is distinct from old.pei then
    new.registrado_por := auth.uid(); new.registrado_em := now();
  end if;
  if new.devolutiva is distinct from (case when tg_op = 'INSERT' then null else old.devolutiva end) then new.devolutiva_por := auth.uid(); new.devolutiva_em := now(); end if;
  return new;
end $$;
drop trigger if exists carimbar_aplicacao on public.aplicacoes;
create trigger carimbar_aplicacao before insert or update on public.aplicacoes for each row execute function public.carimbar_aplicacao();

-- Painel da semana: todo vínculo professor × turma × componente da escola, com plano semanal e aplicação
create or replace function public.painel_semana(p_escola uuid, p_semana date)
returns table (turma text, turno text, componente text, professor text, plano_id uuid, status text, habilidades text[], conteudos text, atividades text, avaliacao text,
  aulas_previstas int, situacao text, aulas_dadas int, evidencias text[], motivo_origem text, motivo text, replanejamento text, pei text, devolutiva text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (eh_admin() or eh_pedagogo_da(p_escola)) then raise exception 'Sem acesso.'; end if;
  return query select t.nome, t.turno, c.nome, pf.nome, ps.id, ps.status, ps.habilidades, ps.conteudos, ps.atividades, ps.avaliacao, ps.aulas_previstas,
    a.situacao, a.aulas_dadas, a.evidencias, a.motivo_origem, a.motivo, a.replanejamento, a.pei, a.devolutiva
  from vinculos v join turmas t on t.id = v.turma_id and t.dono_id is null and t.escola_id = p_escola
  join componentes c on c.id = v.componente_id join perfis pf on pf.id = v.professor_id
  left join planos_semanais ps on ps.turma_id = v.turma_id and ps.componente_id = v.componente_id and ps.semana_inicio = p_semana
  left join aplicacoes a on a.plano_semanal_id = ps.id
  order by pf.nome, t.nome, c.nome;
end $$;
grant execute on function public.painel_semana(uuid, date), public.pode_aplicacao(uuid) to authenticated;
select 'ok' resultado;
