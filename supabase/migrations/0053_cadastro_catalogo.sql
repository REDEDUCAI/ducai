-- DUCAI 0053 (pedido do usuário, 18/12/2026): no cadastro, Estado (27 UFs) › Cidade › Rede (municipal ou estadual) › Escola,
-- a partir do catálogo do Censo Escolar (INEP). Escola ainda não cadastrada é criada na rede oficial ao confirmar a conta.
grant execute on function public.catalogo_municipios(text) to anon;

create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  f public.papel;
  e uuid;
  c catalogo_escolas;
begin
  if m->>'funcao' in ('professor', 'pedagogo') then f := (m->>'funcao')::public.papel; end if;
  if m->>'funcao' = 'individual' then f := 'professor'; end if;
  begin
    e := (m->>'escola')::uuid;
    if not exists (select 1 from public.escolas where id = e) then e := null; end if;
  exception when others then e := null;
  end;
  -- Escola escolhida pelo INEP (catálogo do Censo): usa a cadastrada ou cria na rede oficial (modo avulsa)
  if e is null and coalesce(m->>'escola_inep', '') <> '' and m->>'funcao' <> 'individual' then
    select id into e from escolas where inep = m->>'escola_inep' limit 1;
    if e is null then
      select * into c from catalogo_escolas where inep = m->>'escola_inep';
      if found then
        insert into escolas (nome, inep, municipio, uf, localizacao, modo, censo_ano, rede_id)
        values (c.nome, c.inep, c.municipio, c.uf, c.localizacao, 'avulsa', c.censo_ano, rede_oficial(c.dependencia, c.uf, c.municipio)) returning id into e;
      end if;
    end if;
  end if;
  insert into public.perfis (id, nome, email, funcao_solicitada, escola_solicitada, componentes_solicitados, modo_trabalho)
  values (new.id, coalesce(m->>'nome', ''), new.email, f, case when m->>'funcao' = 'individual' then null else e end,
          coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(m->'componentes') = 'array' then m->'componentes' else '[]'::jsonb end)), '{}'),
          case when m->>'funcao' = 'individual' then 'autonomo' else 'rede' end);
  return new;
end $$;
