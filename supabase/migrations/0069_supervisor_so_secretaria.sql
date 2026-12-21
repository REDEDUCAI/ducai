-- Regra do usuário (21/12/2026): só a secretaria escolar (ou o admin / SEMED gestão) define o pedagogo supervisor
-- e o orientador escolar da turma; o pedagogo não se autoinclui. Consultas e SQL do painel (sem usuário) seguem livres.
create or replace function public.trava_equipe_turma() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.pedagogo_id is distinct from old.pedagogo_id or new.orientador_id is distinct from old.orientador_id)
     and auth.uid() is not null and new.dono_id is null
     and not (eh_admin() or tem_nivel(new.escola_id, array['secretaria','gestao'])) then
    raise exception 'Só a secretaria escolar define o pedagogo supervisor e o orientador da turma.';
  end if;
  return new;
end $$;
drop trigger if exists trava_equipe_turma on public.turmas;
create trigger trava_equipe_turma before update on public.turmas for each row execute function public.trava_equipe_turma();
revoke execute on function public.trava_equipe_turma() from public, anon;
