-- DUCAI 0160 (pedido do usuário, 22/12/2026): pastas, documentos e compartilhamento (Premium).
-- Só o dono e as pessoas que ele escolheu abrem o documento; nem o administrador da plataforma lê.
-- Compartilhar um documento NÃO dá acesso a escola, turma, aluno ou rede.
-- Espaço (plano gratuito do banco): texto até 400 KB, imagem até 200 KB, 20 imagens por documento e 20 MB por conta.
create table if not exists public.documento_pastas (
  id uuid primary key default gen_random_uuid(),
  dono_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 60),
  criado_em timestamptz not null default now());
create unique index if not exists documento_pastas_nome on public.documento_pastas (dono_id, lower(trim(nome)));

create table if not exists public.documentos (
  id uuid primary key default gen_random_uuid(),
  dono_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  pasta_id uuid references public.documento_pastas(id) on delete set null, -- excluir a pasta não exclui os documentos
  titulo text not null default 'Documento sem título' check (length(titulo) <= 160),
  conteudo jsonb not null default '{"type":"doc","content":[]}' check (jsonb_typeof(conteudo) = 'object'),
  tamanho int not null default 0,
  revisao int not null default 1,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  excluido_em timestamptz, -- lixeira
  editando_sessao uuid, editando_por uuid references public.perfis(id) on delete set null, editando_ate timestamptz);
create index if not exists documentos_dono on public.documentos (dono_id);
create index if not exists documentos_pasta on public.documentos (pasta_id);

create table if not exists public.documento_imagens (
  id uuid primary key default gen_random_uuid(),
  documento_id uuid not null references public.documentos(id) on delete cascade,
  dados text not null check (dados ~ '^data:image/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$' and length(dados) <= 280000),
  criado_em timestamptz not null default now());
create index if not exists documento_imagens_doc on public.documento_imagens (documento_id);

create table if not exists public.documento_versoes (
  id uuid primary key default gen_random_uuid(),
  documento_id uuid not null references public.documentos(id) on delete cascade,
  titulo text not null, conteudo jsonb not null, tamanho int not null default 0,
  autor_id uuid references public.perfis(id) on delete set null, autor_nome text,
  criado_em timestamptz not null default now());
create index if not exists documento_versoes_doc on public.documento_versoes (documento_id, criado_em desc);

create table if not exists public.documento_acessos (
  documento_id uuid not null references public.documentos(id) on delete cascade,
  email text not null, -- vale também para quem ainda vai criar a conta com este e-mail
  papel text not null default 'ler' check (papel in ('ler', 'comentar', 'editar')),
  criado_em timestamptz not null default now(), visto_em timestamptz,
  primary key (documento_id, email));
create index if not exists documento_acessos_email on public.documento_acessos (email);

create table if not exists public.documento_comentarios (
  id uuid primary key default gen_random_uuid(),
  documento_id uuid not null references public.documentos(id) on delete cascade,
  autor_id uuid default auth.uid() references public.perfis(id) on delete set null, autor_nome text,
  texto text not null check (length(trim(texto)) between 1 and 2000),
  criado_em timestamptz not null default now());
create index if not exists documento_comentarios_doc on public.documento_comentarios (documento_id);

-- E-mail confirmado de quem está usando (só conta liberada recebe documento de outra pessoa)
create or replace function public.meu_email() returns text language sql stable security definer set search_path = public as $$
  select lower(u.email) from auth.users u join perfis p on p.id = u.id where u.id = auth.uid() and u.email_confirmed_at is not null and p.papel <> 'pendente'
$$;
create or replace function public.docs_comigo() returns setof uuid language sql stable security definer set search_path = public as $$
  select documento_id from documento_acessos where email = meu_email()
$$;
-- dono | editar | comentar | ler | nulo (sem acesso). Na lixeira, só o dono vê.
create or replace function public.doc_papel(p_doc uuid) returns text language sql stable security definer set search_path = public as $$
  select case when d.dono_id = auth.uid() then 'dono' when d.excluido_em is null then (select a.papel from documento_acessos a where a.documento_id = d.id and a.email = meu_email()) end
  from documentos d where d.id = p_doc
$$;
create or replace function public.doc_espaco(p_dono uuid) returns bigint language sql stable security definer set search_path = public as $$
  select coalesce((select sum(tamanho) from documentos where dono_id = p_dono), 0)
    + coalesce((select sum(length(i.dados)) from documento_imagens i join documentos d on d.id = i.documento_id where d.dono_id = p_dono), 0)
    + coalesce((select sum(v.tamanho) from documento_versoes v join documentos d on d.id = v.documento_id where d.dono_id = p_dono), 0)
$$;

create or replace function public.documentos_regras() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform barrar_limite('documentos', (select count(*) from documentos where dono_id = new.dono_id and excluido_em is null));
  end if;
  if new.pasta_id is not null and (tg_op = 'INSERT' or new.pasta_id is distinct from old.pasta_id)
     and not exists (select 1 from documento_pastas where id = new.pasta_id and dono_id = new.dono_id) then raise exception 'Escolha uma pasta sua.'; end if;
  new.titulo := coalesce(nullif(trim(new.titulo), ''), 'Documento sem título');
  if tg_op = 'INSERT' or new.conteudo is distinct from old.conteudo then
    new.tamanho := octet_length(new.conteudo::text);
    if new.tamanho > 400000 then raise exception 'O documento passou do tamanho máximo. Divida o texto em dois documentos.'; end if;
    -- Só barra quando o texto cresce: apagar para liberar espaço sempre funciona
    if (tg_op = 'INSERT' or new.tamanho > old.tamanho) and doc_espaco(new.dono_id) + new.tamanho > 20000000 then
      raise exception 'O espaço de 20 MB dos documentos acabou. Exclua da lixeira o que não usa mais.'; end if;
  end if;
  return new;
end $$;
create or replace function public.documento_pastas_regras() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform barrar_limite('documentos', 0);
  if (select count(*) from documento_pastas where dono_id = new.dono_id) >= 60 then raise exception 'O máximo é de 60 pastas.'; end if;
  return new;
end $$;
create or replace function public.documento_imagens_regras() returns trigger language plpgsql security definer set search_path = public as $$
declare v_dono uuid;
begin
  select dono_id into v_dono from documentos where id = new.documento_id;
  if (select count(*) from documento_imagens where documento_id = new.documento_id) >= 20 then raise exception 'O máximo é de 20 imagens por documento.'; end if;
  if doc_espaco(v_dono) + length(new.dados) > 20000000 then raise exception 'O espaço de 20 MB dos documentos acabou. Exclua da lixeira o que não usa mais.'; end if;
  -- Protege a plataforma inteira: o banco gratuito tem 500 MB
  if pg_database_size(current_database()) > 400000000 then raise exception 'No momento não é possível guardar novas imagens. O texto continua sendo salvo.'; end if;
  return new;
end $$;
create or replace function public.documento_acessos_regras() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then new.documento_id := old.documento_id; new.email := old.email; new.criado_em := old.criado_em; return new; end if;
  new.email := lower(trim(new.email)); new.visto_em := null; new.criado_em := now();
  if new.email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(new.email) > 200 then raise exception 'Confira o e-mail.'; end if;
  if meu_email() is null then raise exception 'Complete os seus dados em Meu perfil para compartilhar.'; end if;
  if new.email = meu_email() then raise exception 'Este é o seu próprio e-mail.'; end if;
  if limite_plano('compartilhar') = 0 then raise exception 'Este recurso não faz parte do seu plano.'; end if;
  if (select count(*) from documento_acessos where documento_id = new.documento_id) >= 30 then raise exception 'O máximo é de 30 pessoas por documento.'; end if;
  return new;
end $$;
create or replace function public.documento_comentarios_regras() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.autor_id := auth.uid(); new.criado_em := now(); new.autor_nome := (select coalesce(nullif(nome, ''), 'Professor(a)') from perfis where id = auth.uid());
  if (select count(*) from documento_comentarios where documento_id = new.documento_id) >= 300 then raise exception 'O máximo é de 300 comentários por documento.'; end if;
  return new;
end $$;
drop trigger if exists regras on public.documentos; create trigger regras before insert or update on public.documentos for each row execute function public.documentos_regras();
drop trigger if exists regras on public.documento_pastas; create trigger regras before insert on public.documento_pastas for each row execute function public.documento_pastas_regras();
drop trigger if exists regras on public.documento_imagens; create trigger regras before insert on public.documento_imagens for each row execute function public.documento_imagens_regras();
drop trigger if exists regras on public.documento_acessos; create trigger regras before insert or update on public.documento_acessos for each row execute function public.documento_acessos_regras();
drop trigger if exists regras on public.documento_comentarios; create trigger regras before insert on public.documento_comentarios for each row execute function public.documento_comentarios_regras();

do $$ declare t text; begin
  foreach t in array array['documento_pastas', 'documentos', 'documento_imagens', 'documento_versoes', 'documento_acessos', 'documento_comentarios'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
drop policy if exists pastas_dono on public.documento_pastas;
create policy pastas_dono on public.documento_pastas for all to authenticated using (dono_id = auth.uid()) with check (dono_id = auth.uid());
drop policy if exists doc_ler on public.documentos; drop policy if exists doc_criar on public.documentos; drop policy if exists doc_mudar on public.documentos; drop policy if exists doc_apagar on public.documentos;
create policy doc_ler on public.documentos for select to authenticated using (dono_id = auth.uid() or (excluido_em is null and id in (select public.docs_comigo())));
create policy doc_criar on public.documentos for insert to authenticated with check (dono_id = auth.uid());
create policy doc_mudar on public.documentos for update to authenticated using (dono_id = auth.uid()) with check (dono_id = auth.uid());
create policy doc_apagar on public.documentos for delete to authenticated using (dono_id = auth.uid() and excluido_em is not null); -- só o que já está na lixeira
drop policy if exists img_ler on public.documento_imagens; drop policy if exists img_criar on public.documento_imagens;
create policy img_ler on public.documento_imagens for select to authenticated using (public.doc_papel(documento_id) is not null);
create policy img_criar on public.documento_imagens for insert to authenticated with check (public.doc_papel(documento_id) in ('dono', 'editar'));
drop policy if exists versao_ler on public.documento_versoes;
create policy versao_ler on public.documento_versoes for select to authenticated using (public.doc_papel(documento_id) in ('dono', 'editar'));
drop policy if exists acesso_ler on public.documento_acessos; drop policy if exists acesso_criar on public.documento_acessos; drop policy if exists acesso_mudar on public.documento_acessos; drop policy if exists acesso_tirar on public.documento_acessos;
create policy acesso_ler on public.documento_acessos for select to authenticated using (email = public.meu_email() or public.doc_papel(documento_id) = 'dono');
create policy acesso_criar on public.documento_acessos for insert to authenticated with check (public.doc_papel(documento_id) = 'dono');
create policy acesso_mudar on public.documento_acessos for update to authenticated using (public.doc_papel(documento_id) = 'dono') with check (public.doc_papel(documento_id) = 'dono');
create policy acesso_tirar on public.documento_acessos for delete to authenticated using (email = public.meu_email() or public.doc_papel(documento_id) = 'dono');
drop policy if exists coment_ler on public.documento_comentarios; drop policy if exists coment_criar on public.documento_comentarios; drop policy if exists coment_apagar on public.documento_comentarios;
create policy coment_ler on public.documento_comentarios for select to authenticated using (public.doc_papel(documento_id) is not null);
create policy coment_criar on public.documento_comentarios for insert to authenticated with check (public.doc_papel(documento_id) in ('dono', 'editar', 'comentar'));
create policy coment_apagar on public.documento_comentarios for delete to authenticated using (public.doc_papel(documento_id) = 'dono' or (autor_id = auth.uid() and public.doc_papel(documento_id) is not null));

grant select, insert, delete on public.documento_pastas to authenticated; grant update (nome) on public.documento_pastas to authenticated;
-- O texto só muda por salvar_documento (que confere quem está editando); aqui, só nome, pasta e lixeira
grant select, delete on public.documentos to authenticated;
grant insert (titulo, conteudo, pasta_id) on public.documentos to authenticated; grant update (titulo, pasta_id, excluido_em) on public.documentos to authenticated;
grant select on public.documento_imagens, public.documento_versoes, public.documento_acessos, public.documento_comentarios to authenticated;
grant insert (documento_id, dados) on public.documento_imagens to authenticated;
grant insert (documento_id, email, papel), update (papel), delete on public.documento_acessos to authenticated;
grant insert (documento_id, texto), delete on public.documento_comentarios to authenticated;

-- Lista da tela Documentos em uma consulta só, sem baixar os textos
create or replace function public.meus_documentos() returns table (id uuid, titulo text, pasta_id uuid, papel text, dono text, atualizado_em timestamptz, excluido_em timestamptz, pessoas int, novo boolean)
language sql stable security definer set search_path = public as $$
  select d.id, d.titulo, d.pasta_id, 'dono', null, d.atualizado_em, d.excluido_em, (select count(*)::int from documento_acessos a where a.documento_id = d.id), false from documentos d where d.dono_id = auth.uid()
  union all
  select d.id, d.titulo, null, a.papel, coalesce(nullif(p.nome, ''), 'Professor(a)'), d.atualizado_em, null, 0, a.visto_em is null
  from documento_acessos a join documentos d on d.id = a.documento_id and d.excluido_em is null join perfis p on p.id = d.dono_id where a.email = meu_email() and d.dono_id <> auth.uid()
  order by 6 desc
$$;

-- Uma pessoa edita por vez. A vaga dura 90 segundos e é renovada enquanto a pessoa está com o documento aberto.
create or replace function public.editar_documento(p_id uuid, p_sessao uuid, p_abrindo boolean default false) returns jsonb language plpgsql security definer set search_path = public as $$
declare d documentos; pp text := doc_papel(p_id);
begin
  if pp is null or pp not in ('dono', 'editar') then return jsonb_build_object('ok', false, 'motivo', 'papel'); end if;
  if pp = 'dono' and limite_plano('documentos') = 0 then return jsonb_build_object('ok', false, 'motivo', 'plano'); end if;
  select * into d from documentos where id = p_id for update;
  if d.excluido_em is not null then return jsonb_build_object('ok', false, 'motivo', 'lixeira'); end if;
  if d.editando_ate > now() and d.editando_sessao <> p_sessao and not (p_abrindo and d.editando_por = auth.uid()) then
    return jsonb_build_object('ok', false, 'motivo', 'ocupado', 'eu', d.editando_por = auth.uid(), 'quem', (select nome from perfis where perfis.id = d.editando_por)); end if;
  update documentos set editando_sessao = p_sessao, editando_por = auth.uid(), editando_ate = now() + interval '90 seconds' where documentos.id = p_id;
  return jsonb_build_object('ok', true, 'revisao', d.revisao);
end $$;
create or replace function public.soltar_documento(p_id uuid, p_sessao uuid) returns void language sql security definer set search_path = public as $$
  update documentos set editando_sessao = null, editando_por = null, editando_ate = null where id = p_id and editando_sessao = p_sessao and editando_por = auth.uid()
$$;
create or replace function public.abrir_documento(p_id uuid, p_sessao uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare pp text := doc_papel(p_id); ed jsonb;
begin
  if pp is null then return null; end if;
  ed := editar_documento(p_id, p_sessao, true);
  update documento_acessos set visto_em = now() where documento_id = p_id and email = meu_email() and visto_em is null;
  return (select jsonb_build_object('id', d.id, 'titulo', d.titulo, 'conteudo', d.conteudo, 'revisao', d.revisao, 'atualizado_em', d.atualizado_em, 'excluido_em', d.excluido_em, 'papel', pp, 'edicao', ed, 'compartilhado', exists (select 1 from documento_acessos a where a.documento_id = d.id),
    'dono', (select nome from perfis where perfis.id = d.dono_id),
    'imagens', (select coalesce(jsonb_object_agg(i.id, i.dados), '{}') from documento_imagens i where i.documento_id = d.id)) from documentos d where d.id = p_id);
end $$;

create or replace function public.salvar_documento(p_id uuid, p_sessao uuid, p_revisao int, p_titulo text, p_conteudo jsonb, p_guardar boolean default false) returns int language plpgsql security definer set search_path = public as $$
declare d documentos; pp text := doc_papel(p_id); u documento_versoes;
begin
  if pp is null or pp not in ('dono', 'editar') then raise exception 'Você não pode mais editar este documento.'; end if;
  if pp = 'dono' and limite_plano('documentos') = 0 then raise exception 'Este recurso não faz parte do seu plano.'; end if;
  select * into d from documentos where id = p_id for update;
  if d.excluido_em is not null then raise exception 'O documento está na lixeira.'; end if;
  -- Outra pessoa (ou outra janela) assumiu a edição: nunca grava por cima
  if d.editando_sessao is distinct from p_sessao and (coalesce(d.editando_ate, '-infinity') > now() or d.revisao <> p_revisao) then raise exception 'CONFLITO'; end if;
  if d.conteudo is distinct from p_conteudo and d.tamanho > 60 then
    select * into u from documento_versoes where documento_id = p_id order by criado_em desc limit 1;
    if p_guardar or u.id is null or u.criado_em < now() - interval '10 minutes' or u.autor_id is distinct from auth.uid() then
      insert into documento_versoes (documento_id, titulo, conteudo, tamanho, autor_id, autor_nome) values (p_id, d.titulo, d.conteudo, d.tamanho, auth.uid(), (select nome from perfis where id = auth.uid()));
      delete from documento_versoes where documento_id = p_id and id not in (select id from documento_versoes where documento_id = p_id order by criado_em desc limit 15);
      -- Imagem retirada do texto há mais de um dia, e que nenhuma versão usa, libera o espaço
      delete from documento_imagens i where i.documento_id = p_id and i.criado_em < now() - interval '1 day' and position(i.id::text in p_conteudo::text) = 0
        and not exists (select 1 from documento_versoes v where v.documento_id = p_id and position(i.id::text in v.conteudo::text) > 0);
    end if;
  end if;
  update documentos set titulo = left(p_titulo, 160), conteudo = p_conteudo, revisao = revisao + 1, atualizado_em = now(), editando_sessao = p_sessao, editando_por = auth.uid(), editando_ate = now() + interval '90 seconds' where id = p_id;
  return d.revisao + 1;
end $$;

-- Cópia com as imagens. Também guarda o texto que não pôde ser salvo por conflito.
create or replace function public.copiar_documento(p_id uuid, p_conteudo jsonb default null) returns uuid language plpgsql security definer set search_path = public as $$
declare d documentos; c text; novo uuid; img documento_imagens; ni uuid; meu boolean;
begin
  if doc_papel(p_id) is null then raise exception 'Documento não encontrado.'; end if;
  select * into d from documentos where id = p_id; meu := d.dono_id = auth.uid();
  c := coalesce(p_conteudo, d.conteudo)::text;
  insert into documentos (dono_id, titulo, conteudo, pasta_id) values (auth.uid(), left(d.titulo, 150) || ' (cópia)', c::jsonb, case when meu then d.pasta_id end) returning id into novo;
  for img in select * from documento_imagens where documento_id = p_id loop
    if position(img.id::text in c) > 0 then
      insert into documento_imagens (documento_id, dados) values (novo, img.dados) returning id into ni;
      c := replace(c, img.id::text, ni::text);
    end if;
  end loop;
  update documentos set conteudo = c::jsonb where id = novo;
  return novo;
end $$;
create or replace function public.meu_espaco() returns bigint language sql stable security definer set search_path = public as $$ select doc_espaco(auth.uid()) $$;

revoke execute on function public.meu_email(), public.docs_comigo(), public.doc_papel(uuid), public.doc_espaco(uuid), public.documentos_regras(), public.documento_pastas_regras(), public.documento_imagens_regras(), public.documento_acessos_regras(), public.documento_comentarios_regras(),
  public.meus_documentos(), public.editar_documento(uuid, uuid, boolean), public.soltar_documento(uuid, uuid), public.abrir_documento(uuid, uuid), public.salvar_documento(uuid, uuid, int, text, jsonb, boolean), public.copiar_documento(uuid, jsonb), public.meu_espaco() from public, anon, authenticated;
grant execute on function public.meu_email(), public.docs_comigo(), public.doc_papel(uuid), public.meus_documentos(), public.editar_documento(uuid, uuid, boolean), public.soltar_documento(uuid, uuid), public.abrir_documento(uuid, uuid),
  public.salvar_documento(uuid, uuid, int, text, jsonb, boolean), public.copiar_documento(uuid, jsonb), public.meu_espaco() to authenticated;
select 'ok' as resultado;
