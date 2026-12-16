-- DUCAI 0009: pedagogo supervisor por turma; só ele (ou o administrador) aprova ou devolve planos da turma.
alter table public.turmas add column if not exists pedagogo_id uuid references public.perfis(id);

create or replace function public.checar_aprovacao() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('aprovado', 'devolvido') and new.status is distinct from old.status then
    if not (public.eh_admin() or exists (select 1 from public.turmas where id = new.turma_id and pedagogo_id = auth.uid())) then
      raise exception 'Somente o pedagogo supervisor desta turma pode aprovar ou devolver o plano.';
    end if;
  end if;
  return new;
end $$;

create trigger checar_aprovacao before update on public.planos_trimestrais
for each row execute function public.checar_aprovacao();
