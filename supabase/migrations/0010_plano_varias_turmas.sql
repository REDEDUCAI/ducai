-- Um plano de ensino por série e componente, valendo para várias turmas
alter table public.planos_trimestrais add column if not exists turmas_ids uuid[] not null default '{}';
update public.planos_trimestrais set turmas_ids = array[turma_id] where cardinality(turmas_ids) = 0;

create or replace function public.checar_turmas_plano() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not (new.turma_id = any(new.turmas_ids)) then new.turmas_ids := array_prepend(new.turma_id, new.turmas_ids); end if;
  if (select count(distinct t.serie) from public.turmas t where t.id = any(new.turmas_ids)) > 1 then
    raise exception 'As turmas de um plano devem ser da mesma série.';
  end if;
  if exists (select 1 from public.planos_trimestrais p where p.id <> new.id and p.componente_id = new.componente_id
             and p.ano_letivo = new.ano_letivo and p.trimestre = new.trimestre and p.turmas_ids && new.turmas_ids) then
    raise exception 'Uma das turmas escolhidas já tem plano deste componente neste trimestre.';
  end if;
  if not public.eh_admin() and (tg_op = 'INSERT' or new.turmas_ids is distinct from old.turmas_ids) and exists (
     select 1 from unnest(new.turmas_ids) x where not public.leciona(x, new.componente_id)) then
    raise exception 'Você só pode incluir turmas em que leciona este componente.';
  end if;
  return new;
end $$;
drop trigger if exists checar_turmas on public.planos_trimestrais;
create trigger checar_turmas before insert or update on public.planos_trimestrais
  for each row execute function public.checar_turmas_plano();
create index if not exists planos_trimestrais_turmas_idx on public.planos_trimestrais using gin (turmas_ids);
