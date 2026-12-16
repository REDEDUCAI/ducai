-- DUCAI 0025: fim da carga do catálogo; escola ativa (TROCAR VÍNCULO); adicionar escola a partir do catálogo
drop policy if exists catalogo_carga on public.catalogo_escolas;
revoke insert on public.catalogo_escolas from anon;

alter table public.perfis add column if not exists escola_ativa_id uuid references public.escolas(id) on delete set null;

create or replace function public.catalogo_municipios(p_uf text) returns table(municipio text)
language sql stable security definer set search_path = public as $$
  select distinct c.municipio from catalogo_escolas c where c.uf = p_uf order by 1 $$;
grant execute on function public.catalogo_municipios(text) to authenticated;

-- Cria (se preciso) a escola a partir do catálogo e registra a atuação do professor
create or replace function public.adicionar_escola_catalogo(p_inep text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c catalogo_escolas; e uuid;
begin
  if auth.uid() is null then raise exception 'Faça login.'; end if;
  select * into c from catalogo_escolas where inep = p_inep;
  if not found then raise exception 'Escola não encontrada no catálogo.'; end if;
  select id into e from escolas where inep = p_inep limit 1;
  if e is null then
    insert into escolas (nome, inep, municipio, uf, localizacao, modo, criado_por, censo_ano)
    values (c.nome, c.inep, c.municipio, c.uf, c.localizacao, 'avulsa', auth.uid(), c.censo_ano) returning id into e;
  end if;
  insert into atuacoes (perfil_id, escola_id) values (auth.uid(), e) on conflict do nothing;
  return e;
end $$;
grant execute on function public.adicionar_escola_catalogo(text) to authenticated;

-- Escolhe o vínculo de trabalho: rede (escola vinculada) ou autônomo numa escola de atuação
create or replace function public.selecionar_vinculo(p_modo text, p_escola uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  select escola_id into v from perfis where id = auth.uid();
  if p_modo = 'rede' then
    if v is null then raise exception 'Você não tem vínculo com uma rede.'; end if;
    update perfis set modo_trabalho = 'rede', escola_ativa_id = v where id = auth.uid();
  elsif p_modo = 'autonomo' then
    if p_escola is not null and p_escola is distinct from v
       and not exists (select 1 from atuacoes where perfil_id = auth.uid() and escola_id = p_escola) then
      raise exception 'Escola não está entre as suas.';
    end if;
    update perfis set modo_trabalho = 'autonomo', escola_ativa_id = p_escola where id = auth.uid();
  else raise exception 'Modo inválido.'; end if;
end $$;
grant execute on function public.selecionar_vinculo(text, uuid) to authenticated;
