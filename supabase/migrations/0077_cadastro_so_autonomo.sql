-- DUCAI 0077 (pedido do usuário, 21/12/2026): o cadastro público ("Criar conta") é SÓ para professor em uso pessoal (autônomo).
-- Sem escolha de função, sem escola e sem vínculo com pedagogo. Pedagogo, professor da rede e demais funções
-- entram apenas pelo cadastro da escola/rede (ficha + convite). Qualquer função enviada pelo formulário vira uso individual.
create or replace function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  publico boolean := coalesce(m->>'funcao', '') in ('individual', 'professor', 'pedagogo');
begin
  insert into public.perfis (id, nome, email, funcao_solicitada, escola_solicitada, componentes_solicitados, modo_trabalho)
  values (new.id, coalesce(m->>'nome', ''), new.email, case when publico then 'professor'::public.papel end, null,
          coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(m->'componentes') = 'array' then m->'componentes' else '[]'::jsonb end)), '{}'),
          case when publico then 'autonomo' else 'rede' end);
  return new;
end $$;
