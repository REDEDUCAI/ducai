-- DUCAI 0342 (pedidos do usuário, 22 e 25/12/2026): Rede DUCAI, a comunidade de professores (Conta Pessoal e redes, Grátis),
-- com a colaboração por materiais: atividade da Sala e planos de aula publicados como cópia.
-- Participação opcional: só entra e só lê quem aceitou as regras. Ninguém lê as tabelas direto: tudo passa pelas funções com_*,
-- que escondem os campos que a pessoa não quis mostrar, os bloqueios e as comunidades privadas.
-- Nenhum dado de aluno, turma, escola ou rede entra aqui. Sem foto nas publicações, só texto.
create table if not exists public.com_perfis (
  id uuid primary key references public.perfis(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 3 and 80),
  apresentacao text check (length(apresentacao) <= 600), uf text check (uf ~ '^[A-Z]{2}$'), municipio text check (length(municipio) <= 80),
  formacao text check (length(formacao) <= 300), componentes text[] not null default '{}', etapas text[] not null default '{}', interesses text check (length(interesses) <= 200),
  lattes text check (lattes ~ '^https?://lattes\.cnpq\.br/[0-9A-Za-z]+$'),
  foto text check (foto ~ '^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$' and length(foto) <= 16000),
  ocultos text[] not null default '{}' check (ocultos <@ array['foto', 'local', 'formacao', 'atuacao', 'interesses', 'lattes']),
  aceite_em timestamptz not null default now(), suspenso_em timestamptz, suspenso_motivo text);
create table if not exists public.com_comunidades (
  id uuid primary key default gen_random_uuid(), nome text not null unique check (length(trim(nome)) between 3 and 80), descricao text not null default '' check (length(descricao) <= 300),
  tipo text not null check (tipo in ('componente', 'etapa', 'territorio', 'interesse')), privada boolean not null default false, ativa boolean not null default true, criado_em timestamptz not null default now());
create table if not exists public.com_membros (
  comunidade_id uuid not null references public.com_comunidades(id) on delete cascade, perfil_id uuid not null references public.com_perfis(id) on delete cascade,
  criado_em timestamptz not null default now(), primary key (comunidade_id, perfil_id));
create index if not exists com_membros_perfil on public.com_membros (perfil_id);
create table if not exists public.com_posts (
  id uuid primary key default gen_random_uuid(), autor_id uuid not null references public.com_perfis(id) on delete cascade,
  tipo text not null check (tipo in ('conversa', 'pergunta', 'relato', 'material')), anexo jsonb check (length(anexo::text) <= 60000), comunidade_id uuid references public.com_comunidades(id) on delete restrict,
  titulo text check (length(titulo) <= 140), texto text not null default '' check (length(texto) <= 5000), relato jsonb check (length(relato::text) <= 14000),
  util_id uuid, criado_em timestamptz not null default now(), editado_em timestamptz, visto_em timestamptz not null default now(),
  oculto_em timestamptz, oculto_motivo text);
create index if not exists com_posts_data on public.com_posts (criado_em desc); create index if not exists com_posts_autor on public.com_posts (autor_id, criado_em desc); create index if not exists com_posts_com on public.com_posts (comunidade_id, criado_em desc);
create table if not exists public.com_comentarios (
  id uuid primary key default gen_random_uuid(), post_id uuid not null references public.com_posts(id) on delete cascade, autor_id uuid not null references public.com_perfis(id) on delete cascade,
  texto text not null check (length(trim(texto)) between 1 and 2000), criado_em timestamptz not null default now(), oculto_em timestamptz, oculto_motivo text);
create index if not exists com_comentarios_post on public.com_comentarios (post_id, criado_em); create index if not exists com_comentarios_autor on public.com_comentarios (autor_id, criado_em);
do $$ begin alter table public.com_posts add constraint com_posts_util foreign key (util_id) references public.com_comentarios(id) on delete set null; exception when duplicate_object then null; end $$;
create table if not exists public.com_marcas (
  post_id uuid not null references public.com_posts(id) on delete cascade, perfil_id uuid not null references public.com_perfis(id) on delete cascade,
  tipo text not null check (tipo in ('gostei', 'salvo')), criado_em timestamptz not null default now(), primary key (post_id, perfil_id, tipo));
create index if not exists com_marcas_perfil on public.com_marcas (perfil_id, tipo);
create table if not exists public.com_bloqueios (
  perfil_id uuid not null references public.com_perfis(id) on delete cascade, bloqueado_id uuid not null references public.com_perfis(id) on delete cascade, criado_em timestamptz not null default now(),
  primary key (perfil_id, bloqueado_id), check (perfil_id <> bloqueado_id));
create index if not exists com_bloqueios_b on public.com_bloqueios (bloqueado_id);
create table if not exists public.com_denuncias (
  id uuid primary key default gen_random_uuid(), quem uuid references public.perfis(id) on delete set null, alvo text not null check (alvo in ('post', 'comentario', 'perfil')), alvo_id uuid not null,
  motivo text not null check (motivo in ('estudante', 'ofensa', 'discriminacao', 'propaganda', 'autoral', 'outro')), detalhe text check (length(detalhe) <= 500),
  criado_em timestamptz not null default now(), resolvido_em timestamptz, resolvido_por uuid references public.perfis(id) on delete set null, decisao text);
create unique index if not exists com_denuncias_uma on public.com_denuncias (quem, alvo, alvo_id) where resolvido_em is null;
create index if not exists com_denuncias_alvo on public.com_denuncias (alvo, alvo_id);
do $$ declare t text; begin
  foreach t in array array['com_perfis', 'com_comunidades', 'com_membros', 'com_posts', 'com_comentarios', 'com_marcas', 'com_bloqueios', 'com_denuncias'] loop
    execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop; end $$;

insert into public.com_comunidades (nome, descricao, tipo, privada) values
  ('Língua Portuguesa', 'Leitura, escrita, oralidade e análise linguística.', 'componente', false), ('Matemática', 'Números, álgebra, geometria, medidas e estatística.', 'componente', false),
  ('Ciências', 'Investigação, experimentos e meio ambiente.', 'componente', false), ('História', 'Fontes, memória e tempo histórico.', 'componente', false),
  ('Geografia', 'Território, mapas e lugar.', 'componente', false), ('Arte', 'Artes visuais, dança, música e teatro.', 'componente', false),
  ('Educação Física', 'Práticas corporais na escola.', 'componente', false), ('Inglês', 'Língua Inglesa na sala de aula.', 'componente', false),
  ('Ciências Humanas no Ensino Médio', 'Sociologia, Filosofia, História e Geografia.', 'componente', false),
  ('Educação Infantil', 'Brincadeiras, interações e desenvolvimento.', 'etapa', false), ('Anos iniciais e alfabetização', 'Do 1º ao 5º ano.', 'etapa', false), ('Anos finais', 'Do 6º ao 9º ano.', 'etapa', false),
  ('Ensino Médio', 'Regular, integral e profissional.', 'etapa', false), ('EJA', 'Educação de Jovens e Adultos.', 'etapa', false),
  ('Educadores do Espírito Santo', 'Troca entre as redes capixabas.', 'territorio', false),
  ('Educação inclusiva', 'Acessibilidade, AEE e trabalho colaborativo.', 'interesse', false), ('Educação antirracista', 'Educação das relações étnico-raciais no dia a dia.', 'interesse', false),
  ('Tecnologias na educação', 'Uso pedagógico, com e sem internet.', 'interesse', false), ('Coordenação e gestão pedagógica', 'Planejamento, formação e acompanhamento.', 'interesse', false),
  ('Cocriadores DUCAI: Turma Fundadora', 'Grupo convidado que ajuda a construir a DUCAI.', 'interesse', true)
on conflict (nome) do nothing;

-- ===== Regras internas =====
create or replace function public.com_ativo() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from com_perfis c join perfis p on p.id = c.id where c.id = auth.uid() and c.suspenso_em is null and p.papel <> 'pendente')
$$;
create or replace function public.com_exige() returns void language plpgsql stable security definer set search_path = public as $$
begin if not com_ativo() then raise exception 'Entre na Rede DUCAI para continuar.'; end if; end $$;
create or replace function public.com_exige_admin() returns void language plpgsql stable security definer set search_path = public as $$
begin if not coalesce(eh_admin(), false) then raise exception 'Só a administração da DUCAI faz isso.'; end if; end $$;
-- A pessoa aparece para mim: não está suspensa e nenhuma das duas bloqueou a outra
create or replace function public.com_vejo(p_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select p_id = auth.uid() or (exists (select 1 from com_perfis c join perfis p on p.id = c.id where c.id = p_id and c.suspenso_em is null and p.papel <> 'pendente')
    and not exists (select 1 from com_bloqueios b where (b.perfil_id = auth.uid() and b.bloqueado_id = p_id) or (b.perfil_id = p_id and b.bloqueado_id = auth.uid())))
$$;
create or replace function public.com_vejo_post(p com_posts) returns boolean language sql stable security definer set search_path = public as $$
  select com_vejo(p.autor_id) and (p.oculto_em is null or p.autor_id = auth.uid())
    and (p.comunidade_id is null or exists (select 1 from com_comunidades c where c.id = p.comunidade_id and (not c.privada or exists (select 1 from com_membros m where m.comunidade_id = c.id and m.perfil_id = auth.uid()))))
$$;
-- CPF e telefone não entram em texto público (endereços de sites são ignorados na conferência)
create or replace function public.com_confere(p_texto text) returns void language plpgsql immutable set search_path = public as $$
declare t text := regexp_replace(coalesce(p_texto, ''), 'https?://\S+', '', 'g');
begin
  if t ~ '\m\d{3}\.?\d{3}\.?\d{3}-?\d{2}\M' or t ~ '\(?\m\d{2}\)?[ .-]*9?\d{4}[ .-]\d{4}\M' then raise exception 'Retire o CPF ou o telefone do texto. A Rede DUCAI não publica esses dados.'; end if;
end $$;
create or replace function public.com_cartao(p_id uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', c.id, 'nome', c.nome, 'foto', case when not 'foto' = any(c.ocultos) then c.foto end, 'equipe', p.papel = 'admin',
    'local', case when not 'local' = any(c.ocultos) then nullif(concat_ws(', ', nullif(c.municipio, ''), c.uf), '') end) from com_perfis c join perfis p on p.id = c.id where c.id = p_id
$$;
create or replace function public.com_resumo(p com_posts) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', p.id, 'tipo', p.tipo, 'titulo', p.titulo, 'texto', p.texto, 'relato', p.relato, 'material', case when p.anexo is not null then jsonb_build_object('tipo', p.anexo->>'tipo', 'componente', p.anexo->>'componente', 'ano', p.anexo->'ano') end, 'criado_em', p.criado_em, 'editado_em', p.editado_em, 'autor', com_cartao(p.autor_id), 'meu', p.autor_id = auth.uid(),
    'comunidade_id', p.comunidade_id, 'comunidade', (select nome from com_comunidades where id = p.comunidade_id), 'util_id', p.util_id, 'oculto', p.oculto_em is not null, 'oculto_motivo', p.oculto_motivo,
    'comentarios', (select count(*) from com_comentarios c where c.post_id = p.id and c.oculto_em is null and com_vejo(c.autor_id)), 'gostei', (select count(*) from com_marcas m where m.post_id = p.id and m.tipo = 'gostei'),
    'gostei_meu', exists (select 1 from com_marcas m where m.post_id = p.id and m.tipo = 'gostei' and m.perfil_id = auth.uid()), 'salvo', exists (select 1 from com_marcas m where m.post_id = p.id and m.tipo = 'salvo' and m.perfil_id = auth.uid()))
$$;

-- ===== Meu perfil =====
create or replace function public.com_meu() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('perfil', (select to_jsonb(c) from com_perfis c where c.id = auth.uid()), 'liberado', exists (select 1 from perfis where id = auth.uid() and papel <> 'pendente'),
    'sugestao', (select jsonb_build_object('nome', p.nome, 'componentes', p.disciplinas) from perfis p where p.id = auth.uid()),
    'bloqueados', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome) order by c.nome), '[]') from com_bloqueios b join com_perfis c on c.id = b.bloqueado_id where b.perfil_id = auth.uid()))
$$;
create or replace function public.com_salvar_perfil(p jsonb, p_aceito boolean default false) returns void language plpgsql security definer set search_path = public as $$
declare novo boolean := not exists (select 1 from com_perfis where id = auth.uid());
  lista_c text[] := array(select left(x, 60) from jsonb_array_elements_text(coalesce(p->'componentes', '[]')) x limit 12); lista_e text[] := array(select left(x, 60) from jsonb_array_elements_text(coalesce(p->'etapas', '[]')) x limit 12);
begin
  if not exists (select 1 from perfis where id = auth.uid() and papel <> 'pendente') then raise exception 'A sua conta ainda não foi liberada.'; end if;
  if novo and p_aceito is not true then raise exception 'Para entrar, aceite as regras da Rede DUCAI.'; end if;
  if not novo then perform com_exige(); end if;
  perform com_confere(concat_ws(' ', p->>'nome', p->>'apresentacao', p->>'formacao', p->>'interesses', p->>'municipio'));
  insert into com_perfis (id, nome, apresentacao, uf, municipio, formacao, componentes, etapas, interesses, lattes, foto, ocultos)
  values (auth.uid(), trim(p->>'nome'), nullif(trim(p->>'apresentacao'), ''), nullif(p->>'uf', ''), nullif(trim(p->>'municipio'), ''), nullif(trim(p->>'formacao'), ''), lista_c, lista_e, nullif(trim(p->>'interesses'), ''),
    nullif(trim(p->>'lattes'), ''), nullif(p->>'foto', ''), array(select jsonb_array_elements_text(coalesce(p->'ocultos', '[]'))))
  on conflict (id) do update set nome = excluded.nome, apresentacao = excluded.apresentacao, uf = excluded.uf, municipio = excluded.municipio, formacao = excluded.formacao, componentes = excluded.componentes, etapas = excluded.etapas,
    interesses = excluded.interesses, lattes = excluded.lattes, foto = excluded.foto, ocultos = excluded.ocultos;
exception when check_violation then raise exception 'Confira os campos: o nome precisa de 3 letras ou mais e o Lattes começa com http://lattes.cnpq.br/.';
end $$;
-- Sair apaga o perfil e tudo o que a pessoa publicou. Quem está suspenso continua suspenso.
create or replace function public.com_sair() returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from com_perfis where id = auth.uid() and suspenso_em is not null) then
    delete from com_posts where autor_id = auth.uid(); delete from com_comentarios where autor_id = auth.uid(); delete from com_marcas where perfil_id = auth.uid(); delete from com_membros where perfil_id = auth.uid();
    update com_perfis set apresentacao = null, uf = null, municipio = null, formacao = null, componentes = '{}', etapas = '{}', interesses = null, lattes = null, foto = null where id = auth.uid();
  else delete from com_perfis where id = auth.uid(); end if;
end $$;

-- ===== Pessoas =====
create or replace function public.com_pessoa(p_id uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform com_exige(); if not com_vejo(p_id) then return null; end if;
  return (select com_cartao(c.id) || jsonb_build_object('apresentacao', c.apresentacao, 'desde', c.aceite_em, 'eu', c.id = auth.uid(), 'formacao', case when not 'formacao' = any(c.ocultos) then c.formacao end,
    'componentes', case when not 'atuacao' = any(c.ocultos) then c.componentes else '{}' end, 'etapas', case when not 'atuacao' = any(c.ocultos) then c.etapas else '{}' end,
    'interesses', case when not 'interesses' = any(c.ocultos) then c.interesses end, 'lattes', case when not 'lattes' = any(c.ocultos) then c.lattes end) from com_perfis c where c.id = p_id);
end $$;
create or replace function public.com_pessoas(p_busca text default null, p_uf text default null, p_componente text default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare b text := '%' || replace(replace(replace(coalesce(trim(p_busca), ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform com_exige();
  -- A busca não encontra ninguém por um campo que a pessoa escondeu
  return (select coalesce(jsonb_agg(com_pessoa(x.id) order by x.nome), '[]') from (select c.id, c.nome from com_perfis c where c.id <> auth.uid() and com_vejo(c.id)
    and (p_uf is null or (c.uf = p_uf and not 'local' = any(c.ocultos))) and (p_componente is null or (p_componente = any(c.componentes) and not 'atuacao' = any(c.ocultos)))
    and (c.nome ilike b or (c.municipio ilike b and not 'local' = any(c.ocultos)) or (c.interesses ilike b and not 'interesses' = any(c.ocultos))) order by c.nome limit 60) x);
end $$;
create or replace function public.com_bloquear(p_id uuid, p_sim boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform com_exige();
  if p_sim then insert into com_bloqueios values (auth.uid(), p_id) on conflict do nothing; else delete from com_bloqueios where perfil_id = auth.uid() and bloqueado_id = p_id; end if;
end $$;

-- ===== Comunidades =====
create or replace function public.com_lista_comunidades() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform com_exige();
  return (select coalesce(jsonb_agg(x order by x->>'tipo', x->>'nome'), '[]') from (select jsonb_build_object('id', c.id, 'nome', c.nome, 'descricao', c.descricao, 'tipo', c.tipo, 'privada', c.privada, 'participo', m.perfil_id is not null,
    'pessoas', (select count(*) from com_membros n where n.comunidade_id = c.id)) x from com_comunidades c left join com_membros m on m.comunidade_id = c.id and m.perfil_id = auth.uid() where c.ativa and (not c.privada or m.perfil_id is not null)) y);
end $$;
create or replace function public.com_participar(p_id uuid, p_sim boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform com_exige();
  if not p_sim then delete from com_membros where comunidade_id = p_id and perfil_id = auth.uid(); return; end if;
  if not exists (select 1 from com_comunidades where id = p_id and ativa and not privada) then raise exception 'Esta comunidade é só para convidados.'; end if;
  insert into com_membros values (p_id, auth.uid()) on conflict do nothing;
end $$;

-- ===== Publicações =====
create or replace function public.com_feed(p_onde text default 'todas', p_tipo text default null, p_comunidade uuid default null, p_autor uuid default null, p_busca text default null, p_antes timestamptz default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare b text := '%' || replace(replace(replace(coalesce(trim(p_busca), ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
begin
  perform com_exige();
  return (select coalesce(jsonb_agg(com_resumo(x::com_posts) order by x.criado_em desc), '[]') from (select p.* from com_posts p where com_vejo_post(p)
    and (p_tipo is null or p.tipo = p_tipo) and (p_comunidade is null or p.comunidade_id = p_comunidade) and (p_autor is null or p.autor_id = p_autor) and (p_antes is null or p.criado_em < p_antes)
    and (p_onde <> 'minhas' or p.comunidade_id in (select comunidade_id from com_membros where perfil_id = auth.uid()))
    and (p_onde <> 'salvas' or exists (select 1 from com_marcas m where m.post_id = p.id and m.tipo = 'salvo' and m.perfil_id = auth.uid()))
    and (p_busca is null or p.titulo ilike b or p.texto ilike b or exists (select 1 from jsonb_each_text(p.relato) r where r.value ilike b)) order by p.criado_em desc limit 20) x);
end $$;
create or replace function public.com_abrir(p_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare p com_posts;
begin
  perform com_exige(); select * into p from com_posts where id = p_id;
  if p.id is null or not com_vejo_post(p) then return null; end if;
  if p.autor_id = auth.uid() then update com_posts set visto_em = now() where id = p_id; end if;
  return com_resumo(p) || jsonb_build_object('anexo', p.anexo, 'respostas', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'texto', c.texto, 'criado_em', c.criado_em, 'autor', com_cartao(c.autor_id), 'meu', c.autor_id = auth.uid(), 'oculto', c.oculto_em is not null, 'oculto_motivo', c.oculto_motivo) order by c.criado_em), '[]')
    from com_comentarios c where c.post_id = p_id and com_vejo(c.autor_id) and (c.oculto_em is null or c.autor_id = auth.uid())));
end $$;
create or replace function public.com_publicar(p_id uuid, p_tipo text, p_comunidade uuid, p_titulo text, p_texto text, p_relato jsonb default null) returns uuid language plpgsql security definer set search_path = public as $$
declare r jsonb; v uuid; k text; ti text := nullif(trim(p_titulo), ''); tx text := coalesce(trim(p_texto), '');
begin
  perform com_exige();
  if p_tipo = 'material' then raise exception 'Compartilhe o material pela tela onde ele foi criado.'; end if;
  if p_tipo = 'relato' then
    r := '{}'; foreach k in array array['contexto', 'etapa', 'problema', 'estrategia', 'aplicacao', 'resultado', 'evidencia', 'aprendizado', 'material'] loop
      if nullif(trim(p_relato->>k), '') is not null then r := r || jsonb_build_object(k, left(trim(p_relato->>k), 1500)); end if; end loop;
    if ti is null or not (r ?& array['contexto', 'estrategia', 'resultado']) then raise exception 'No relato, preencha o tema, o contexto, a estratégia e o resultado percebido.'; end if;
    tx := '';
  elsif length(tx) < 3 and not (p_tipo = 'pergunta' and ti is not null) then raise exception 'Escreva o texto da publicação.';
  elsif p_tipo = 'pergunta' and ti is null then raise exception 'Escreva a pergunta no título.'; end if;
  perform com_confere(concat_ws(' ', ti, tx, (select string_agg(value, ' ') from jsonb_each_text(r))));
  if p_comunidade is not null and not exists (select 1 from com_comunidades c where c.id = p_comunidade and c.ativa and (not c.privada or exists (select 1 from com_membros m where m.comunidade_id = c.id and m.perfil_id = auth.uid()))) then raise exception 'Escolha uma comunidade da lista.'; end if;
  if p_id is not null then
    update com_posts set titulo = ti, texto = tx, relato = r, comunidade_id = p_comunidade, editado_em = now() where id = p_id and autor_id = auth.uid() and tipo = p_tipo and oculto_em is null returning id into v;
    if v is null then raise exception 'Esta publicação não pode ser editada.'; end if; return v;
  end if;
  if (select count(*) from com_posts where autor_id = auth.uid() and criado_em > now() - interval '1 day') >= 15 then raise exception 'O máximo é de 15 publicações por dia.'; end if;
  insert into com_posts (autor_id, tipo, comunidade_id, titulo, texto, relato) values (auth.uid(), p_tipo, p_comunidade, ti, tx, r) returning id into v; return v;
end $$;
create or replace function public.com_comentar(p_post uuid, p_texto text) returns uuid language plpgsql security definer set search_path = public as $$
declare p com_posts; v uuid;
begin
  perform com_exige(); select * into p from com_posts where id = p_post;
  if p.id is null or not com_vejo_post(p) or p.oculto_em is not null then raise exception 'Esta publicação não está mais disponível.'; end if;
  if length(trim(coalesce(p_texto, ''))) = 0 then raise exception 'Escreva a resposta.'; end if;
  perform com_confere(p_texto);
  if (select count(*) from com_comentarios where autor_id = auth.uid() and criado_em > now() - interval '1 day') >= 80 then raise exception 'O máximo é de 80 respostas por dia.'; end if;
  insert into com_comentarios (post_id, autor_id, texto) values (p_post, auth.uid(), trim(p_texto)) returning id into v; return v;
end $$;
-- O autor apaga o que escreveu; o autor da publicação também pode apagar respostas dela
create or replace function public.com_apagar(p_alvo text, p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_alvo = 'post' then delete from com_posts where id = p_id and autor_id = auth.uid();
  else delete from com_comentarios c where c.id = p_id and (c.autor_id = auth.uid() or (com_ativo() and exists (select 1 from com_posts p where p.id = c.post_id and p.autor_id = auth.uid()))); end if;
  if not found then raise exception 'Não encontrado.'; end if;
end $$;
create or replace function public.com_marcar(p_post uuid, p_tipo text, p_sim boolean) returns void language plpgsql security definer set search_path = public as $$
declare p com_posts;
begin
  perform com_exige(); select * into p from com_posts where id = p_post;
  if p.id is null or not com_vejo_post(p) then raise exception 'Esta publicação não está mais disponível.'; end if;
  if p_sim then insert into com_marcas values (p_post, auth.uid(), p_tipo) on conflict do nothing; else delete from com_marcas where post_id = p_post and perfil_id = auth.uid() and tipo = p_tipo; end if;
end $$;
create or replace function public.com_ajudou(p_post uuid, p_comentario uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform com_exige();
  update com_posts set util_id = p_comentario where id = p_post and autor_id = auth.uid() and tipo = 'pergunta' and (p_comentario is null or exists (select 1 from com_comentarios c where c.id = p_comentario and c.post_id = p_post and c.autor_id <> auth.uid() and c.oculto_em is null));
  if not found then raise exception 'Só quem perguntou marca a resposta que ajudou.'; end if;
end $$;
-- Para o sino: minhas publicações com respostas que ainda não vi
create or replace function public.com_avisos() returns jsonb language sql stable security definer set search_path = public as $$
  select case when com_ativo() then (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'titulo', x.titulo, 'n', x.n)), '[]') from (select p.id, coalesce(p.titulo, left(p.texto, 60)) titulo, count(*) n from com_posts p join com_comentarios c on c.post_id = p.id and c.criado_em > p.visto_em and c.autor_id <> p.autor_id and c.oculto_em is null
    where p.autor_id = auth.uid() and com_vejo(c.autor_id) group by p.id order by max(c.criado_em) desc limit 10) x) else '[]' end
$$;

-- ===== Materiais (colaboração entre professores) =====
-- Vai uma cópia só com o conteúdo pedagógico: sem turma, escola, datas, notas ou alunos. Só o autor do original compartilha.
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
    select concat_ws(' · ', 'Plano de aula', c.nome), c.nome, nullif(substring(coalesce(t.serie, t.nome) from '\d+'), '')::int, jsonb_strip_nulls(jsonb_build_object('habilidades', to_jsonb(s.habilidades), 'conteudos', nullif(s.conteudos, ''), 'atividades', nullif(s.atividades, ''), 'recursos', nullif(s.recursos, ''), 'avaliacao', nullif(s.avaliacao, ''),
      'aulas', (select coalesce(jsonb_agg(jsonb_build_object('habilidades', x->'habilidades', 'conteudo', x->>'conteudo', 'metodologia', x->>'metodologia', 'avaliacao', x->>'avaliacao')), '[]') from jsonb_array_elements(s.aulas) x where coalesce(x->>'conteudo', '') || coalesce(x->>'metodologia', '') <> '')))
      into ti, comp, an, a from planos_semanais s join componentes c on c.id = s.componente_id join turmas t on t.id = s.turma_id where s.id = p_id and s.professor_id = auth.uid();
  elsif p_tipo = 'trimestral' then
    select concat_ws(' · ', 'Plano trimestral', c.nome, s.trimestre || 'º trimestre'), c.nome, nullif(substring(coalesce(t.serie, t.nome) from '\d+'), '')::int, jsonb_strip_nulls(jsonb_build_object('habilidades', to_jsonb(s.habilidades), 'objetivos', nullif(s.objetivos, ''), 'metodologia', nullif(s.metodologia, ''), 'recursos', nullif(s.recursos, ''), 'avaliacao', nullif(s.avaliacao, '')))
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

-- ===== Denúncia e moderação =====
create or replace function public.com_denunciar(p_alvo text, p_id uuid, p_motivo text, p_detalhe text default null) returns void language plpgsql security definer set search_path = public as $$
declare p com_posts; c com_comentarios; n int;
begin
  perform com_exige();
  if p_alvo = 'comentario' then select * into c from com_comentarios where id = p_id; if c.id is null or c.autor_id = auth.uid() or not com_vejo(c.autor_id) then raise exception 'Não encontrado.'; end if; end if;
  if p_alvo in ('post', 'comentario') then select * into p from com_posts where id = coalesce(c.post_id, p_id); if p.id is null or not com_vejo_post(p) or (p_alvo = 'post' and p.autor_id = auth.uid()) then raise exception 'Não encontrado.'; end if;
  elsif p_id = auth.uid() or not com_vejo(p_id) then raise exception 'Não encontrado.'; end if;
  if (select count(*) from com_denuncias where quem = auth.uid() and criado_em > now() - interval '1 day') >= 20 then raise exception 'O máximo é de 20 denúncias por dia.'; end if;
  insert into com_denuncias (quem, alvo, alvo_id, motivo, detalhe) values (auth.uid(), p_alvo, p_id, p_motivo, nullif(trim(left(p_detalhe, 500)), '')) on conflict do nothing;
  -- Exposição de estudante sai do ar na primeira denúncia; os outros motivos, na terceira. A administração decide depois.
  select count(*) into n from com_denuncias where alvo = p_alvo and alvo_id = p_id and resolvido_em is null;
  if p_motivo = 'estudante' or n >= 3 then
    if p_alvo = 'post' then update com_posts set oculto_em = now(), oculto_motivo = 'Em análise pela administração, porque recebeu denúncia.' where id = p_id and oculto_em is null;
    elsif p_alvo = 'comentario' then update com_comentarios set oculto_em = now(), oculto_motivo = 'Em análise pela administração, porque recebeu denúncia.' where id = p_id and oculto_em is null; end if;
  end if;
end $$;
-- A administração lê só o que foi denunciado, sem o nome de quem denunciou
create or replace function public.com_moderacao() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform com_exige_admin();
  return jsonb_build_object('pessoas', (select count(*) from com_perfis), 'publicacoes', (select count(*) from com_posts), 'respostas', (select count(*) from com_comentarios),
    'suspensos', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nome', nome, 'motivo', suspenso_motivo, 'em', suspenso_em)), '[]') from com_perfis where suspenso_em is not null),
    'comunidades', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'nome', c.nome, 'descricao', c.descricao, 'tipo', c.tipo, 'privada', c.privada, 'ativa', c.ativa, 'pessoas', (select count(*) from com_membros m where m.comunidade_id = c.id)) order by c.nome), '[]') from com_comunidades c),
    'denuncias', (select coalesce(jsonb_agg(x order by x->>'desde'), '[]') from (select jsonb_build_object('alvo', d.alvo, 'alvo_id', d.alvo_id, 'desde', min(d.criado_em), 'motivos', jsonb_agg(jsonb_build_object('motivo', d.motivo, 'detalhe', d.detalhe)),
      'oculto', coalesce((select oculto_em is not null from com_posts where id = d.alvo_id), (select oculto_em is not null from com_comentarios where id = d.alvo_id), false),
      'autor', (select nome from com_perfis where id = coalesce((select autor_id from com_posts where id = d.alvo_id), (select autor_id from com_comentarios where id = d.alvo_id), d.alvo_id)),
      'texto', coalesce((select concat_ws(E'\n', titulo, nullif(texto, ''), (select string_agg(value, E'\n') from jsonb_each_text(relato)), anexo::text) from com_posts where id = d.alvo_id), (select texto from com_comentarios where id = d.alvo_id), (select concat_ws(E'\n', nome, apresentacao, formacao, interesses) from com_perfis where id = d.alvo_id), 'Já foi apagado pelo autor.')) x
      from com_denuncias d where d.resolvido_em is null group by d.alvo, d.alvo_id) y));
end $$;
create or replace function public.com_moderar(p_alvo text, p_id uuid, p_acao text, p_motivo text default null) returns void language plpgsql security definer set search_path = public as $$
declare a uuid; mo text := nullif(trim(p_motivo), '');
begin
  perform com_exige_admin();
  if p_acao not in ('manter', 'ocultar', 'suspender', 'reativar') then raise exception 'Ação inválida.'; end if;
  if p_acao in ('ocultar', 'suspender') and mo is null then raise exception 'Escreva o motivo. A pessoa vai ler.'; end if;
  a := case p_alvo when 'post' then (select autor_id from com_posts where id = p_id) when 'comentario' then (select autor_id from com_comentarios where id = p_id) else p_id end;
  if p_acao = 'suspender' and exists (select 1 from perfis where id = a and papel = 'admin') then raise exception 'A conta da administração não pode ser suspensa.'; end if;
  if p_acao = 'manter' then update com_posts set oculto_em = null, oculto_motivo = null where p_alvo = 'post' and id = p_id; update com_comentarios set oculto_em = null, oculto_motivo = null where p_alvo = 'comentario' and id = p_id;
  elsif p_acao = 'reativar' then update com_perfis set suspenso_em = null, suspenso_motivo = null where id = a;
  else
    update com_posts set oculto_em = now(), oculto_motivo = mo where p_alvo = 'post' and id = p_id; update com_comentarios set oculto_em = now(), oculto_motivo = mo where p_alvo = 'comentario' and id = p_id;
    if p_acao = 'suspender' then update com_perfis set suspenso_em = now(), suspenso_motivo = mo where id = a; end if;
  end if;
  update com_denuncias set resolvido_em = now(), resolvido_por = auth.uid(), decisao = concat_ws(': ', p_acao, mo) where alvo = p_alvo and alvo_id = p_id and resolvido_em is null;
end $$;
create or replace function public.com_salvar_comunidade(p_id uuid, p_nome text, p_descricao text, p_tipo text, p_privada boolean, p_ativa boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  perform com_exige_admin();
  if p_id is null then insert into com_comunidades (nome, descricao, tipo, privada, ativa) values (trim(p_nome), trim(coalesce(p_descricao, '')), p_tipo, p_privada, p_ativa);
  -- Comunidade privada nunca vira aberta: exporia o que foi escrito em particular
  else update com_comunidades set nome = trim(p_nome), descricao = trim(coalesce(p_descricao, '')), tipo = p_tipo, privada = privada or p_privada, ativa = p_ativa where id = p_id; end if;
exception when unique_violation then raise exception 'Já existe uma comunidade com este nome.';
end $$;
create or replace function public.com_convidar(p_comunidade uuid, p_email text, p_sim boolean default true) returns void language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  perform com_exige_admin();
  select c.id into v from com_perfis c join perfis p on p.id = c.id where lower(p.email) = lower(trim(p_email));
  if v is null then raise exception 'Esta pessoa ainda não entrou na Rede DUCAI. Peça que ela entre primeiro.'; end if;
  if p_sim then insert into com_membros values (p_comunidade, v) on conflict do nothing; else delete from com_membros where comunidade_id = p_comunidade and perfil_id = v; end if;
end $$;
create or replace function public.com_pendentes() returns int language sql stable security definer set search_path = public as $$ select case when eh_admin() then (select count(distinct (alvo, alvo_id))::int from com_denuncias where resolvido_em is null) else 0 end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure as nome, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'com\_%' loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.nome);
    if f.proname not in ('com_ativo', 'com_exige', 'com_exige_admin', 'com_vejo', 'com_vejo_post', 'com_confere', 'com_cartao', 'com_resumo') then execute format('grant execute on function %s to authenticated', f.nome); end if;
  end loop; end $$;
notify pgrst, 'reload schema';
select 'ok' as resultado;
