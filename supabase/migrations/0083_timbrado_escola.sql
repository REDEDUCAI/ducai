-- DUCAI 0083 (pedido do usuário, 21/12/2026): timbrado da escola para os documentos impressos.
-- Logo da rede vem de redes.logo; a escola cadastra a própria logo, endereço e contato (rodapé).
alter table public.escolas add column if not exists logo text;
alter table public.escolas add column if not exists endereco text;
alter table public.escolas add column if not exists telefone text;
alter table public.escolas add column if not exists email_contato text;

-- Só a secretaria/gestão da escola, a SEMED gestão (via admin) ou o admin editam o timbrado
create or replace function public.salvar_timbrado(p_escola uuid, p_logo text, p_endereco text, p_telefone text, p_email text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (eh_admin() or tem_nivel(p_escola, array['secretaria','gestao'])) then
    raise exception 'Só a secretaria da escola edita o timbrado.';
  end if;
  if p_logo is not null and length(p_logo) > 600000 then
    raise exception 'Imagem grande demais. Use uma logo menor.';
  end if;
  update escolas set logo = nullif(p_logo, ''), endereco = nullif(trim(p_endereco), ''),
    telefone = nullif(trim(p_telefone), ''), email_contato = nullif(trim(p_email), '')
  where id = p_escola;
end $$;
revoke execute on function public.salvar_timbrado(uuid, text, text, text, text) from public, anon;
grant execute on function public.salvar_timbrado(uuid, text, text, text, text) to authenticated;
