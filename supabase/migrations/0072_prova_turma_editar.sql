-- Editar a prova já vinculada à turma: ao trocar as questões, sorteia de novo a ordem de cada aluno.
-- Bloqueado se algum aluno já foi corrigido (a correção usa a ordem antiga).
create or replace function public.reordenar_prova_turma() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.turma_id is null or new.questoes is not distinct from old.questoes then return new; end if;
  if exists (select 1 from provas_alunos where prova_id = new.id and corrigido_em is not null) then
    raise exception 'Esta prova já tem alunos corrigidos: não é possível trocar as questões.';
  end if;
  update provas_alunos pa set ordem = (select array_agg(i order by random()) from generate_series(1, coalesce(array_length(new.questoes, 1), 0)) i)
   where pa.prova_id = new.id;
  return new;
end $$;
drop trigger if exists reordenar_prova_turma on public.provas;
create trigger reordenar_prova_turma after update of questoes on public.provas for each row execute function public.reordenar_prova_turma();
