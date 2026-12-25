-- DUCAI 0329 (pedido do usuário, 25/12/2026): foto de perfil pequena, uma por conta.
-- Pasta privada (sem endereço público), até 100 KB, e cada pessoa só alcança o próprio arquivo: <id da conta>/foto.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 102400, array['image/webp', 'image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists fotos_propria on storage.objects;
create policy fotos_propria on storage.objects for all to authenticated
  using (bucket_id = 'fotos' and name = auth.uid()::text || '/foto')
  with check (bucket_id = 'fotos' and name = auth.uid()::text || '/foto');
select 'ok' as resultado;
