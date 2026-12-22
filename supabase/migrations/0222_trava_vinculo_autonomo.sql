-- DUCAI 0222 (aprovado pelo usuário, 22/12/2026): a Conta Pessoal é só para professores também em selecionar_vinculo (TROCAR VÍNCULO).
create or replace function public.selecionar_vinculo(p_modo text, p_escola uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  select escola_id into v from perfis where id = auth.uid();
  if p_modo = 'rede' then
    if v is null then raise exception 'Você não tem vínculo com uma rede.'; end if;
    update perfis set modo_trabalho = 'rede', escola_ativa_id = v where id = auth.uid();
  elsif p_modo = 'autonomo' then
    if not exists (select 1 from perfis where id = auth.uid() and papel = 'professor') then raise exception 'A Conta Pessoal é só para professores.'; end if;
    if p_escola is not null and p_escola is distinct from v
       and not exists (select 1 from atuacoes where perfil_id = auth.uid() and escola_id = p_escola) then
      raise exception 'Escola não está entre as suas.';
    end if;
    update perfis set modo_trabalho = 'autonomo', escola_ativa_id = p_escola where id = auth.uid();
  else raise exception 'Modo inválido.'; end if;
end $$;
select 'ok' as resultado;
