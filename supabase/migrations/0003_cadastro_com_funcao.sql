-- DUCAI 0003: no cadastro a pessoa escolhe função, escola e componentes; o administrador autoriza.
alter table public.perfis
  add column if not exists funcao_solicitada public.papel,
  add column if not exists escola_solicitada uuid references public.escolas(id),
  add column if not exists componentes_solicitados text[] not null default '{}';

create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  f public.papel;
  e uuid;
begin
  if m->>'funcao' in ('professor', 'pedagogo') then f := (m->>'funcao')::public.papel; end if;
  begin
    e := (m->>'escola')::uuid;
    if not exists (select 1 from public.escolas where id = e) then e := null; end if;
  exception when others then e := null;
  end;
  insert into public.perfis (id, nome, email, funcao_solicitada, escola_solicitada, componentes_solicitados)
  values (new.id, coalesce(m->>'nome', ''), new.email, f, e,
          coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(m->'componentes') = 'array' then m->'componentes' else '[]'::jsonb end)), '{}'));
  return new;
end $$;

-- Só o administrador define função e escola
create or replace function public.definir_perfil(usuario uuid, novo_papel public.papel, escola uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.eh_admin() then raise exception 'Somente o administrador pode autorizar ou alterar perfis'; end if;
  update public.perfis set papel = novo_papel, escola_id = escola where id = usuario;
  if not found then raise exception 'Usuário não encontrado'; end if;
end $$;

-- A tela de cadastro (antes do login) precisa listar escolas e componentes
grant usage on schema public to anon;
grant select on public.escolas, public.componentes to anon;
create policy escolas_ler_cadastro on public.escolas for select to anon using (true);
create policy componentes_ler_cadastro on public.componentes for select to anon using (true);
