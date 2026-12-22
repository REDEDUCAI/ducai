-- Uso autônomo é só do professor (regra do usuário, 21/12/2026; confirmada em 22/12): pedagogo e demais funções
-- da rede não ativam o modo autônomo. Quem é professor e também tem função pedagógica (papel professor) continua podendo.
create or replace function public.definir_modo_trabalho(p_modo text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_modo not in ('rede', 'autonomo') then raise exception 'Modo inválido.'; end if;
  if p_modo = 'rede' and not exists (select 1 from perfis where id = auth.uid() and escola_id is not null) then
    raise exception 'Você não tem vínculo com uma rede. Use o modo autônomo.';
  end if;
  if p_modo = 'autonomo' and not exists (select 1 from perfis where id = auth.uid() and papel = 'professor') then
    raise exception 'O uso autônomo é só para professores.';
  end if;
  update perfis set modo_trabalho = p_modo where id = auth.uid();
end $$;
grant execute on function public.definir_modo_trabalho(text) to authenticated;
select 'ok' as resultado;
