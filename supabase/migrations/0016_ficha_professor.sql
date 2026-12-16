-- Ficha cadastral do professor. Pode ser criada pelo pedagogo/admin antes de o professor ter acesso;
-- quando ele se cadastra com o mesmo e-mail, a ficha é ligada ao perfil (a autorização continua com o admin).
create table if not exists public.fichas_professores (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid references public.escolas(id),
  perfil_id uuid unique references public.perfis(id) on delete set null,
  nome text not null,
  email text not null,
  telefone text,
  matricula text,
  vinculo_funcional text,
  formacao text,
  pos_graduacao text,
  carga_horaria text,
  disciplinas text[] not null default '{}',
  observacoes text,
  criado_por uuid references public.perfis(id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create unique index if not exists fichas_professores_email on public.fichas_professores (lower(email));
alter table public.fichas_professores enable row level security;
create policy fp_ler on public.fichas_professores for select to authenticated
  using (perfil_id = auth.uid() or public.eh_admin() or public.eh_pedagogo_da(escola_id));
create policy fp_gerir on public.fichas_professores for all to authenticated
  using (public.eh_admin() or public.eh_pedagogo_da(escola_id)) with check (public.eh_admin() or public.eh_pedagogo_da(escola_id));
grant select, insert, update, delete on public.fichas_professores to authenticated;

-- Ficha nova encontra perfil já existente com o mesmo e-mail
create or replace function public.ligar_ficha() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.perfil_id is null then
    select id into new.perfil_id from public.perfis where lower(email) = lower(new.email) limit 1;
  end if;
  if new.perfil_id is not null and cardinality(new.disciplinas) > 0 then
    update public.perfis set disciplinas = new.disciplinas where id = new.perfil_id and cardinality(disciplinas) = 0;
  end if;
  new.atualizado_em := now();
  return new;
end $$;
drop trigger if exists ligar_ficha on public.fichas_professores;
create trigger ligar_ficha before insert or update on public.fichas_professores for each row execute function public.ligar_ficha();

-- Perfil novo encontra ficha pré-cadastrada
create or replace function public.ligar_perfil_ficha() returns trigger
language plpgsql security definer set search_path = public as $$
declare f public.fichas_professores;
begin
  select * into f from public.fichas_professores where lower(email) = lower(new.email) and perfil_id is null limit 1;
  if found then
    update public.fichas_professores set perfil_id = new.id where id = f.id;
    update public.perfis set funcao_solicitada = 'professor', escola_solicitada = coalesce(escola_solicitada, f.escola_id),
      disciplinas = case when cardinality(disciplinas) = 0 then f.disciplinas else disciplinas end,
      nome = case when nome = '' then f.nome else nome end
    where id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists ligar_perfil_ficha on public.perfis;
create trigger ligar_perfil_ficha after insert on public.perfis for each row execute function public.ligar_perfil_ficha();
