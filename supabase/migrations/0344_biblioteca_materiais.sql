-- DUCAI 0344 (pedido do usuário, 25/12/2026): Biblioteca de materiais, página de uso comum a todas as contas liberadas.
-- Mostra só o que o professor compartilhou com autorização (publicações do tipo 'material'). Para ler e baixar não é preciso
-- entrar na Rede DUCAI; publicar continua exigindo. A foto do perfil de quem compartilhou passa a aparecer, salvo se ocultada.

-- Código interno do ano ou série (mesma regra de src/lib/ano.js): séries do Médio e etapas da EJA não viram "1º ano"
create or replace function public.com_nivel(p_serie text, p_turno text) returns int language sql immutable set search_path = public as $$
  select case when x.n is null then null
    when p_serie ~* 's[ée]rie' and x.n <= 3 then x.n + case when p_turno = 'Noturno' then 12 else 9 end
    when p_serie ~* 'etapa' then case when x.n <= 3 then 20 + x.n when x.n between 5 and 8 then 30 + x.n end
    else x.n end from (select nullif(substring(p_serie from '^\d+'), '')::int as n) x
$$;
create or replace function public.com_compartilhar(p_tipo text, p_id uuid, p_texto text default '', p_autorizo boolean default false) returns uuid language plpgsql security definer set search_path = public as $$
declare a jsonb; ti text; comp text; an int; v uuid;
begin
  perform com_exige();
  if p_autorizo is not true then raise exception 'Marque a autorização para compartilhar.'; end if;
  if p_tipo = 'atividade' then
    select s.titulo, c.nome, s.ano, jsonb_build_object('palavras', s.palavras, 'componente_id', s.componente_id,
      'questoes', (select coalesce(jsonb_agg(q.id), '[]') from questoes q where q.id = any(s.questoes) and (q.compartilhada or q.situacao = 'aprovada')))
      into ti, comp, an, a from sala_atividades s left join componentes c on c.id = s.componente_id where s.id = p_id and s.autor_id = auth.uid() and not s.modelo;
  elsif p_tipo = 'semanal' then
    select concat_ws(' · ', 'Plano de aula', c.nome), c.nome, com_nivel(coalesce(t.serie, t.nome), t.turno::text), jsonb_strip_nulls(jsonb_build_object('habilidades', to_jsonb(s.habilidades), 'conteudos', nullif(s.conteudos, ''), 'atividades', nullif(s.atividades, ''), 'recursos', nullif(s.recursos, ''), 'avaliacao', nullif(s.avaliacao, ''),
      'aulas', (select coalesce(jsonb_agg(jsonb_build_object('habilidades', x->'habilidades', 'conteudo', x->>'conteudo', 'metodologia', x->>'metodologia', 'avaliacao', x->>'avaliacao')), '[]') from jsonb_array_elements(s.aulas) x where coalesce(x->>'conteudo', '') || coalesce(x->>'metodologia', '') <> '')))
      into ti, comp, an, a from planos_semanais s join componentes c on c.id = s.componente_id join turmas t on t.id = s.turma_id where s.id = p_id and s.professor_id = auth.uid();
  elsif p_tipo = 'trimestral' then
    select concat_ws(' · ', 'Plano trimestral', c.nome, s.trimestre || 'º trimestre'), c.nome, com_nivel(coalesce(t.serie, t.nome), t.turno::text), jsonb_strip_nulls(jsonb_build_object('habilidades', to_jsonb(s.habilidades), 'objetivos', nullif(s.objetivos, ''), 'metodologia', nullif(s.metodologia, ''), 'recursos', nullif(s.recursos, ''), 'avaliacao', nullif(s.avaliacao, '')))
      into ti, comp, an, a from planos_trimestrais s join componentes c on c.id = s.componente_id join turmas t on t.id = s.turma_id where s.id = p_id and s.professor_id = auth.uid();
  else raise exception 'Material inválido.'; end if;
  if a is null then raise exception 'Salve o material antes. Só quem criou pode compartilhar.'; end if;
  if p_tipo = 'atividade' and a->'palavras' = '[]' and a->'questoes' = '[]' then raise exception 'A atividade está vazia.'; end if;
  if p_tipo <> 'atividade' and (a - 'aulas' - 'habilidades') = '{}' and coalesce(a->'aulas', '[]') = '[]' and coalesce(a->'habilidades', '[]') = '[]' then raise exception 'O plano está vazio.'; end if;
  a := a || jsonb_build_object('tipo', p_tipo, 'componente', comp, 'ano', an);
  if length(a::text) > 60000 then raise exception 'O material é grande demais para compartilhar.'; end if;
  perform com_confere(concat_ws(' ', ti, p_texto, a->>'conteudos', a->>'atividades', a->>'recursos', a->>'avaliacao', a->>'objetivos', a->>'metodologia', (a->'aulas')::text, (a->'palavras')::text));
  if (select count(*) from com_posts where autor_id = auth.uid() and criado_em > now() - interval '1 day') >= 15 then raise exception 'O máximo é de 15 publicações por dia.'; end if;
  insert into com_posts (autor_id, tipo, titulo, texto, anexo) values (auth.uid(), 'material', left(ti, 140), left(coalesce(trim(p_texto), ''), 1000), a) returning id into v; return v;
end $$;

create or replace function public.com_exige_leitor() returns void language plpgsql stable security definer set search_path = public as $$
begin if not exists (select 1 from perfis where id = auth.uid() and papel <> 'pendente') then raise exception 'A sua conta ainda não foi liberada.'; end if; end $$;

create or replace function public.com_autor_material(p_id uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select com_cartao(p_id) || jsonb_build_object('tem_foto', not 'foto' = any(c.ocultos),
    'selo', (select x.programa from participantes x where x.perfil_id = p_id)) from com_perfis c where c.id = p_id
$$;
create or replace function public.com_item_material(p com_posts) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', p.id, 'titulo', p.titulo, 'texto', p.texto, 'criado_em', p.criado_em, 'tipo', p.anexo->>'tipo', 'componente', p.anexo->>'componente', 'ano', p.anexo->'ano',
    'amostra', left(concat_ws(E'\n', p.anexo->>'objetivos', p.anexo->>'conteudos', p.anexo->'aulas'->0->>'conteudo', p.anexo->'aulas'->0->>'metodologia', p.anexo->>'metodologia', p.anexo->>'atividades',
      (select string_agg(x->>'palavra', ', ') from jsonb_array_elements(coalesce(p.anexo->'palavras', '[]')) x),
      (select q.enunciado from questoes q where q.id::text = p.anexo->'questoes'->>0 and (q.compartilhada or q.situacao = 'aprovada'))), 320),
    'autor', com_autor_material(p.autor_id))
$$;

create or replace function public.com_biblioteca(p_busca text default null, p_componente text default null, p_ano int default null, p_tipo text default null, p_antes timestamptz default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare b text := '%' || replace(replace(replace(coalesce(trim(p_busca), ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform com_exige_leitor();
  return jsonb_build_object(
    'itens', (select coalesce(jsonb_agg(com_item_material(x::com_posts) order by x.criado_em desc), '[]') from (select p.* from com_posts p where p.tipo = 'material' and p.oculto_em is null and com_vejo(p.autor_id)
      and (p_componente is null or p.anexo->>'componente' = p_componente) and (p_ano is null or p.anexo->>'ano' = p_ano::text) and (p_tipo is null or p.anexo->>'tipo' = p_tipo) and (p_antes is null or p.criado_em < p_antes)
      and (p.titulo ilike b or p.texto ilike b or (p.anexo - 'componente_id' - 'questoes')::text ilike b) order by p.criado_em desc limit 24) x),
    'grupos', (select coalesce(jsonb_agg(jsonb_build_object('componente', g.c, 'ano', g.a, 'n', g.n) order by g.c, g.a), '[]') from (select p.anexo->>'componente' as c, (p.anexo->>'ano')::int as a, count(*) as n
      from com_posts p where p.tipo = 'material' and p.oculto_em is null and com_vejo(p.autor_id) group by 1, 2) g));
end $$;

-- Material completo para ler e baixar. As questões vão sem o gabarito.
create or replace function public.com_material(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p com_posts;
begin
  perform com_exige_leitor();
  select * into p from com_posts where id = p_id and tipo = 'material' and oculto_em is null;
  if p.id is null or not com_vejo(p.autor_id) then return null; end if;
  return com_item_material(p) || jsonb_build_object('anexo', p.anexo, 'questoes', (select coalesce(jsonb_agg(jsonb_build_object('enunciado', q.enunciado, 'alternativas', q.alternativas, 'formato', q.formato, 'imagem', q.imagem) order by o.i), '[]')
    from jsonb_array_elements_text(coalesce(p.anexo->'questoes', '[]')) with ordinality o(id, i) join questoes q on q.id::text = o.id and (q.compartilhada or q.situacao = 'aprovada')));
end $$;

-- Foto do perfil: além da própria pessoa, quem tem conta liberada vê a de quem compartilhou material e não a ocultou
create or replace function public.com_foto_publica(p_nome text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfis where id = auth.uid() and papel <> 'pendente') and exists (select 1 from com_posts p join com_perfis c on c.id = p.autor_id
    where p.autor_id::text || '/foto' = p_nome and p.tipo = 'material' and p.oculto_em is null and not 'foto' = any(c.ocultos) and com_vejo(c.id))
$$;
drop policy if exists fotos_biblioteca on storage.objects;
create policy fotos_biblioteca on storage.objects for select to authenticated using (bucket_id = 'fotos' and public.com_foto_publica(name));

revoke execute on function public.com_nivel(text, text), public.com_exige_leitor(), public.com_autor_material(uuid), public.com_item_material(com_posts),
  public.com_biblioteca(text, text, int, text, timestamptz), public.com_material(uuid), public.com_foto_publica(text) from public, anon;
revoke execute on function public.com_exige_leitor(), public.com_autor_material(uuid), public.com_item_material(com_posts) from authenticated;
grant execute on function public.com_biblioteca(text, text, int, text, timestamptz), public.com_material(uuid), public.com_foto_publica(text) to authenticated;
select 'ok' as resultado;
