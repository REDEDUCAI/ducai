-- Imagens dos Documentos saem do banco e vão para a área de arquivos (pasta privada "documentos").
-- No banco fica só o endereço. Caminho: <quem enviou>/<uuid>. Cópias de documento usam o mesmo arquivo.
do $$ begin
  if exists (select 1 from public.documento_imagens) then raise exception 'Há imagens no banco: copie para a área de arquivos antes.'; end if;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documentos', 'documentos', false, 210000, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

alter table public.documento_imagens drop column dados;
alter table public.documento_imagens add column arquivo text not null check (arquivo ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}$');
alter table public.documento_imagens add column tamanho int not null default 0;
create index if not exists documento_imagens_arquivo on public.documento_imagens (arquivo);
revoke insert on public.documento_imagens from authenticated;
grant insert (documento_id, arquivo) on public.documento_imagens to authenticated;

-- A pessoa vê o arquivo se ele está em um documento que ela pode abrir
create or replace function public.imagem_visivel(p_nome text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from documento_imagens i where i.arquivo = p_nome and doc_papel(i.documento_id) is not null)
$$;
create or replace function public.imagem_em_uso(p_nome text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from documento_imagens where arquivo = p_nome)
$$;
-- Arquivos que nenhum documento usa: os da própria pessoa (o administrador limpa os de contas excluídas)
create or replace function public.imagens_sobrando(p_tudo boolean default false) returns setof text language sql stable security definer set search_path = public as $$
  select o.name from storage.objects o where o.bucket_id = 'documentos' and (o.name like auth.uid()::text || '/%' or eh_admin())
    and not exists (select 1 from documento_imagens i where i.arquivo = o.name)
    and (p_tudo or o.created_at < now() - interval '10 minutes')
  limit 200
$$;
-- Envio: só na própria pasta, sem acumular arquivos soltos e sem passar do espaço gratuito (1 GB)
create or replace function public.pode_enviar_imagem() returns boolean language sql stable security definer set search_path = public as $$
  select (select count(*) from storage.objects o where o.bucket_id = 'documentos' and o.name like auth.uid()::text || '/%'
      and not exists (select 1 from documento_imagens i where i.arquivo = o.name)) < 10
    and coalesce((select sum((metadata->>'size')::bigint) from storage.objects), 0) < 800000000
$$;

create or replace function public.doc_espaco(p_dono uuid) returns bigint language sql stable security definer set search_path = public as $$
  select coalesce((select sum(tamanho) from documentos where dono_id = p_dono), 0)
    + coalesce((select sum(i.tamanho) from documento_imagens i join documentos d on d.id = i.documento_id where d.dono_id = p_dono), 0)
    + coalesce((select sum(v.tamanho) from documento_versoes v join documentos d on d.id = v.documento_id where d.dono_id = p_dono), 0)
$$;

create or replace function public.documento_imagens_regras() returns trigger language plpgsql security definer set search_path = public as $$
declare v_dono uuid;
begin
  select dono_id into v_dono from documentos where id = new.documento_id;
  if new.arquivo not like auth.uid()::text || '/%' and not imagem_visivel(new.arquivo) then raise exception 'Imagem não encontrada.'; end if;
  new.tamanho := (select (metadata->>'size')::int from storage.objects where bucket_id = 'documentos' and name = new.arquivo);
  if new.tamanho is null then raise exception 'A imagem não chegou. Tente de novo.'; end if;
  if (select count(*) from documento_imagens where documento_id = new.documento_id) >= 20 then raise exception 'O máximo é de 20 imagens por documento.'; end if;
  if doc_espaco(v_dono) + new.tamanho > 20000000 then raise exception 'O espaço de 20 MB dos documentos acabou. Exclua da lixeira o que não usa mais.'; end if;
  return new;
end $$;

drop policy if exists documentos_ler on storage.objects; drop policy if exists documentos_enviar on storage.objects; drop policy if exists documentos_apagar on storage.objects;
create policy documentos_ler on storage.objects for select to authenticated
  using (bucket_id = 'documentos' and (name like auth.uid()::text || '/%' or public.imagem_visivel(name) or (public.eh_admin() and not public.imagem_em_uso(name))));
create policy documentos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'documentos' and name ~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}$') and public.pode_enviar_imagem());
create policy documentos_apagar on storage.objects for delete to authenticated
  using (bucket_id = 'documentos' and not public.imagem_em_uso(name) and (name like auth.uid()::text || '/%' or public.eh_admin()));

revoke execute on function public.imagem_visivel(text), public.imagem_em_uso(text), public.imagens_sobrando(boolean), public.pode_enviar_imagem() from public, anon;
grant execute on function public.imagem_visivel(text), public.imagem_em_uso(text), public.imagens_sobrando(boolean), public.pode_enviar_imagem() to authenticated;

create or replace function public.abrir_documento(p_id uuid, p_sessao uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare pp text := doc_papel(p_id); ed jsonb;
begin
  if pp is null then return null; end if;
  ed := editar_documento(p_id, p_sessao, true);
  update documento_acessos set visto_em = now() where documento_id = p_id and email = meu_email() and visto_em is null;
  return (select jsonb_build_object('id', d.id, 'titulo', d.titulo, 'conteudo', d.conteudo, 'revisao', d.revisao, 'atualizado_em', d.atualizado_em, 'excluido_em', d.excluido_em, 'papel', pp, 'edicao', ed, 'compartilhado', exists (select 1 from documento_acessos a where a.documento_id = d.id),
    'dono', (select nome from perfis where perfis.id = d.dono_id),
    'imagens', (select coalesce(jsonb_object_agg(i.id, i.arquivo), '{}') from documento_imagens i where i.documento_id = d.id)) from documentos d where d.id = p_id);
end $$;
create or replace function public.copiar_documento(p_id uuid, p_conteudo jsonb default null) returns uuid language plpgsql security definer set search_path = public as $$
declare d documentos; c text; novo uuid; img documento_imagens; ni uuid; meu boolean;
begin
  if doc_papel(p_id) is null then raise exception 'Documento não encontrado.'; end if;
  select * into d from documentos where id = p_id; meu := d.dono_id = auth.uid();
  c := coalesce(p_conteudo, d.conteudo)::text;
  insert into documentos (dono_id, titulo, conteudo, pasta_id) values (auth.uid(), left(d.titulo, 150) || ' (cópia)', c::jsonb, case when meu then d.pasta_id end) returning id into novo;
  for img in select * from documento_imagens where documento_id = p_id loop
    if position(img.id::text in c) > 0 then
      insert into documento_imagens (documento_id, arquivo) values (novo, img.arquivo) returning id into ni;
      c := replace(c, img.id::text, ni::text);
    end if;
  end loop;
  update documentos set conteudo = c::jsonb where id = novo;
  return novo;
end $$;
