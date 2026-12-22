-- DUCAI 0260 (pedido do usuário, 22/12/2026): questão criada pelo professor vai para o banco compartilhado,
-- com autorização obrigatória. Aditiva: as questões já existentes não mudam (compartilhada = false).
alter table public.questoes add column if not exists compartilhada boolean not null default false;
alter table public.questoes add column if not exists autorizacao_em timestamptz;

create or replace function public.questao_em_uso_por_outro(p_id uuid, p_autor uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from provas where questoes @> array[p_id] and criado_por is distinct from p_autor)
      or exists (select 1 from sala_atividades where questoes @> array[p_id] and autor_id is distinct from p_autor)
$$;
revoke execute on function public.questao_em_uso_por_outro(uuid, uuid) from public, anon, authenticated;

create or replace function public.questao_compartilhamento() returns trigger language plpgsql security definer set search_path = public as $$
declare mudou boolean;
begin
  -- Cargas do sistema (sem usuário) e a administração não passam pela trava
  if auth.uid() is null or eh_admin() then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_op = 'DELETE' then
    if old.compartilhada and questao_em_uso_por_outro(old.id, old.autor_id) then
      raise exception 'Esta questão já está na prova ou atividade de outro professor e não pode ser excluída.'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    -- Cópia adaptada dentro de uma prova fica só naquela prova
    if new.adaptada then new.compartilhada := false; new.autorizacao_em := null; return new; end if;
    if not new.compartilhada then raise exception 'Marque a caixa de autorização de compartilhamento para gravar a questão.'; end if;
    if exists (select 1 from perfis where id = auth.uid() and papel = 'pendente') then
      raise exception 'Conclua o seu cadastro para gravar questões.'; end if;
    new.autorizacao_em := now();
    return new;
  end if;
  mudou := (new.enunciado, new.alternativas, new.correta, new.formato, new.imagem) is distinct from (old.enunciado, old.alternativas, old.correta, old.formato, old.imagem);
  if old.compartilhada then
    new.compartilhada := true; new.adaptada := old.adaptada; new.autorizacao_em := old.autorizacao_em;
    if mudou and questao_em_uso_por_outro(old.id, old.autor_id) then
      raise exception 'Esta questão já está na prova ou atividade de outro professor. Crie uma nova questão.'; end if;
    return new;
  end if;
  -- Só o próprio autor autoriza; editar o conteúdo de questão própria exige a caixa marcada
  if auth.uid() is distinct from old.autor_id then new.compartilhada := false; new.autorizacao_em := null; return new; end if;
  if mudou and not new.adaptada and not new.compartilhada then raise exception 'Marque a caixa de autorização de compartilhamento para gravar a questão.'; end if;
  new.autorizacao_em := case when new.compartilhada then now() end;
  return new;
end $$;
drop trigger if exists questao_compartilhamento on public.questoes;
create trigger questao_compartilhamento before insert or update or delete on public.questoes
  for each row execute function public.questao_compartilhamento();

drop policy if exists questoes_ler on public.questoes;
create policy questoes_ler on public.questoes for select to authenticated using (situacao = 'aprovada' or compartilhada or autor_id = auth.uid() or public.eh_admin() or public.eh_pedagogo_da(escola_id) or (adaptada and public.questao_em_prova_visivel(id)));
select 'ok' as resultado;
