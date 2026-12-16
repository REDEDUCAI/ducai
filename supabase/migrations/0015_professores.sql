-- Cada turma tem só um professor por componente; disciplinas do professor definidas pelo pedagogo/admin
create unique index if not exists vinculos_turma_componente_unico on public.vinculos (turma_id, componente_id);
alter table public.perfis add column if not exists disciplinas text[] not null default '{}';
update public.perfis set disciplinas = componentes_solicitados where cardinality(disciplinas) = 0 and papel = 'professor';

create or replace function public.definir_disciplinas(usuario uuid, cods text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.eh_admin() or exists (select 1 from public.perfis p where p.id = usuario and public.eh_pedagogo_da(p.escola_id))) then
    raise exception 'Sem permissão para alterar este professor.';
  end if;
  update public.perfis set disciplinas = cods where id = usuario;
end $$;
grant execute on function public.definir_disciplinas(uuid, text[]) to authenticated;
