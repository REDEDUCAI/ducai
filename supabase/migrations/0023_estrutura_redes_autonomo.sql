-- DUCAI 0023: esqueleto central -> redes (municipal/estadual) + uso autônomo do professor
alter table public.redes add column if not exists tipo text not null default 'municipal' check (tipo in ('municipal', 'estadual', 'privada', 'outra'));

alter table public.escolas add column if not exists criado_por uuid references public.perfis(id),
  add column if not exists municipio text, add column if not exists uf text;
update public.escolas set municipio = censo->>'NO_MUNICIPIO', uf = censo->>'SG_UF' where censo is not null and municipio is null;
-- Professor pode cadastrar uma escola fora das redes (para uso autônomo)
create policy escolas_criar_autonomo on public.escolas for insert to authenticated
  with check (criado_por = auth.uid() and rede_id is null and modo = 'avulsa');
create policy escolas_editar_autonomo on public.escolas for update to authenticated
  using (criado_por = auth.uid() and rede_id is null) with check (criado_por = auth.uid() and rede_id is null and modo = 'avulsa');

-- Escolas onde o professor atua de forma autônoma (sem vínculo de rede)
create table if not exists public.atuacoes (
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  escola_id uuid not null references public.escolas(id) on delete cascade,
  criado_em timestamptz not null default now(),
  primary key (perfil_id, escola_id));
alter table public.atuacoes enable row level security;
create policy atuacoes_minhas on public.atuacoes for all to authenticated
  using (perfil_id = auth.uid() or public.eh_admin()) with check (perfil_id = auth.uid());
grant select, insert, delete on public.atuacoes to authenticated;

-- Modo de trabalho: rede (escola vinculada) ou autônomo (minhas escolas e turmas)
alter table public.perfis add column if not exists modo_trabalho text not null default 'rede' check (modo_trabalho in ('rede', 'autonomo'));
create or replace function public.definir_modo_trabalho(p_modo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_modo not in ('rede', 'autonomo') then raise exception 'Modo inválido.'; end if;
  if p_modo = 'rede' and not exists (select 1 from perfis where id = auth.uid() and escola_id is not null) then
    raise exception 'Você não tem vínculo com uma rede. Use o modo autônomo.';
  end if;
  update perfis set modo_trabalho = p_modo where id = auth.uid();
end $$;
grant execute on function public.definir_modo_trabalho(text) to authenticated;

-- Cadastro individual: funcao = 'individual' vira professor sem escola, no modo autônomo (autorização continua com o admin)
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  f public.papel;
  e uuid;
begin
  if m->>'funcao' in ('professor', 'pedagogo') then f := (m->>'funcao')::public.papel; end if;
  if m->>'funcao' = 'individual' then f := 'professor'; end if;
  begin
    e := (m->>'escola')::uuid;
    if not exists (select 1 from public.escolas where id = e) then e := null; end if;
  exception when others then e := null;
  end;
  insert into public.perfis (id, nome, email, funcao_solicitada, escola_solicitada, componentes_solicitados, modo_trabalho)
  values (new.id, coalesce(m->>'nome', ''), new.email, f, case when m->>'funcao' = 'individual' then null else e end,
          coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(m->'componentes') = 'array' then m->'componentes' else '[]'::jsonb end)), '{}'),
          case when m->>'funcao' = 'individual' then 'autonomo' else 'rede' end);
  return new;
end $$;

-- Turma própria: na escola vinculada ou numa escola de atuação autônoma
drop policy if exists turmas_dono on public.turmas;
create policy turmas_dono on public.turmas for all to authenticated
  using (dono_id = auth.uid())
  with check (dono_id = auth.uid() and (escola_id = public.minha_escola()
    or exists (select 1 from public.atuacoes a where a.perfil_id = auth.uid() and a.escola_id = turmas.escola_id)));
