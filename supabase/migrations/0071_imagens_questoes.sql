-- Recorte das imagens das questões no navegador (sem custo: Supabase Storage do plano gratuito)
alter table public.questoes add column if not exists imagem_original text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('questoes', 'questoes', true, 2097152, array['image/webp','image/png','image/jpeg'])
on conflict (id) do nothing;

drop policy if exists questoes_img_ler on storage.objects;
create policy questoes_img_ler on storage.objects for select to public using (bucket_id = 'questoes');
drop policy if exists questoes_img_enviar on storage.objects;
create policy questoes_img_enviar on storage.objects for insert to authenticated with check (bucket_id = 'questoes');
