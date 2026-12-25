-- DUCAI 0333 (REGRA do usuário, 25/12/2026): turma da rede com alunos ou registros não é apagada.
-- Vale para qualquer pessoa e função. Turma vazia (criada por engano) ainda pode ser apagada. Turmas próprias não mudam.
create or replace function public.guardar_turma_da_rede() returns trigger language plpgsql security definer set search_path = public as $$
declare f record; tem boolean;
begin
  if old.dono_id is not null then return old; end if;
  -- Olha toda tabela ligada à turma, inclusive as criadas no futuro (professores e horários são só a montagem da turma)
  for f in select c.conrelid::regclass as tabela, a.attname as coluna from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'public.turmas'::regclass and c.conrelid::regclass::text not in ('vinculos', 'horarios', 'turmas') loop
    execute format('select exists (select 1 from %s where %I = $1)', f.tabela, f.coluna) into tem using old.id;
    if tem then raise exception 'Esta turma da rede tem alunos ou registros: eles não podem ser apagados.' using errcode = 'check_violation'; end if;
  end loop;
  return old;
end $$;
revoke execute on function public.guardar_turma_da_rede() from public, anon, authenticated;
drop trigger if exists aa_turma_da_rede on public.turmas;
create trigger aa_turma_da_rede before delete on public.turmas for each row execute function public.guardar_turma_da_rede();
