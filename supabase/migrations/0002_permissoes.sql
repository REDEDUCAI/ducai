-- DUCAI 0002: permissões explícitas para usuários logados (projetos novos do Supabase não concedem por padrão).
-- O que cada um vê continua controlado pelas regras RLS da 0001.
grant usage on schema public to authenticated;
grant select on public.redes, public.escolas, public.componentes, public.turmas, public.vinculos, public.perfis to authenticated;
grant insert, update, delete on public.redes, public.escolas, public.componentes, public.turmas, public.vinculos to authenticated;
grant update (nome) on public.perfis to authenticated;
grant execute on function public.meu_papel(), public.minha_escola(), public.eh_admin(), public.eh_pedagogo_da(uuid),
  public.definir_perfil(uuid, public.papel, uuid) to authenticated;
