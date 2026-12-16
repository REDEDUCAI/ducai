-- Histórico de envios, aprovações e devoluções dos planos trimestrais
create table if not exists public.planos_historico (
  id uuid primary key default gen_random_uuid(),
  plano_id uuid not null references public.planos_trimestrais(id) on delete cascade,
  acao text not null,
  por uuid references public.perfis(id),
  observacao text,
  em timestamptz not null default now()
);
alter table public.planos_historico enable row level security;
create policy ph_ler on public.planos_historico for select to authenticated using (
  exists (select 1 from public.planos_trimestrais p where p.id = plano_id and (p.professor_id = auth.uid() or public.gere_turma(p.turma_id))));
grant select on public.planos_historico to authenticated;

create or replace function public.registrar_historico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.planos_historico (plano_id, acao, por, observacao)
    values (new.id, new.status, auth.uid(), case when new.status in ('devolvido', 'aprovado') then new.observacao_pedagogo end);
  end if;
  return new;
end $$;
drop trigger if exists registrar_historico on public.planos_trimestrais;
create trigger registrar_historico after insert or update on public.planos_trimestrais for each row execute function public.registrar_historico();

-- Termo de ciência da LGPD no primeiro acesso
alter table public.perfis add column if not exists lgpd_aceite_em timestamptz;
create or replace function public.aceitar_lgpd() returns void
language sql security definer set search_path = public as $$
  update public.perfis set lgpd_aceite_em = now() where id = auth.uid() and lgpd_aceite_em is null;
$$;
grant execute on function public.aceitar_lgpd() to authenticated;
