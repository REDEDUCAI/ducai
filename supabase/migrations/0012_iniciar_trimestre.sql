-- Abertura do trimestre pelo pedagogo: avaliações da escola (fixas), projeto interdisciplinar e orientações.
-- Sem abertura, ninguém registra plano trimestral das turmas da escola.
create table if not exists public.aberturas_trimestre (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id),
  ano_letivo int not null,
  trimestre int not null check (trimestre between 1 and 3),
  avaliacoes jsonb not null default '[]',
  projeto jsonb not null default '{}',
  prazo_entrega date,
  orientacoes text,
  iniciado boolean not null default false,
  iniciado_em timestamptz,
  iniciado_por uuid references public.perfis(id),
  atualizado_em timestamptz not null default now(),
  unique (escola_id, ano_letivo, trimestre)
);
alter table public.aberturas_trimestre enable row level security;
create policy at_ler on public.aberturas_trimestre for select to authenticated using (true);
create policy at_gerir on public.aberturas_trimestre for all to authenticated
  using (public.eh_admin() or public.eh_pedagogo_da(escola_id)) with check (public.eh_admin() or public.eh_pedagogo_da(escola_id));
grant select, insert, update on public.aberturas_trimestre to authenticated;

alter table public.planos_trimestrais add column if not exists projeto jsonb not null default '{}';

create or replace function public.checar_trimestre_iniciado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.aberturas_trimestre a join public.turmas t on t.escola_id = a.escola_id
                 where t.id = new.turma_id and a.ano_letivo = new.ano_letivo and a.trimestre = new.trimestre and a.iniciado) then
    raise exception 'O pedagogo ainda não iniciou o %º trimestre nesta escola.', new.trimestre;
  end if;
  return new;
end $$;
drop trigger if exists checar_trimestre on public.planos_trimestrais;
create trigger checar_trimestre before insert or update on public.planos_trimestrais
  for each row execute function public.checar_trimestre_iniciado();
