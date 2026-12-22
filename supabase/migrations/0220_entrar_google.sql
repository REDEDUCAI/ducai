-- DUCAI 0220 (pedido do usuário, 22/12/2026): entrar com o Google.
-- Conta nova criada pelo Google = Conta Pessoal de professor(a), igual ao cadastro público (0077). CPF, nascimento e termo
-- de proteção de dados continuam obrigatórios. Quem já tem conta com o mesmo e-mail entra na própria conta (o Supabase une).
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  google boolean := coalesce(new.raw_app_meta_data->>'provider', '') = 'google' and new.invited_at is null;
  publico boolean := google or coalesce(m->>'funcao', '') in ('individual', 'professor', 'pedagogo');
begin
  insert into public.perfis (id, nome, email, funcao_solicitada, escola_solicitada, componentes_solicitados, modo_trabalho)
  values (new.id, coalesce(m->>'nome', case when google then coalesce(m->>'full_name', m->>'name') end, ''), new.email, case when publico then 'professor'::public.papel end, null,
          coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(m->'componentes') = 'array' then m->'componentes' else '[]'::jsonb end)), '{}'),
          case when publico then 'autonomo' else 'rede' end);
  return new;
end $$;
select 'ok' as resultado;
