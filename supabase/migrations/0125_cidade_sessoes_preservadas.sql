-- DUCAI 0125 (regra do usuário, 25/12/2026): na rede, o que o profissional criou não some quando ele sai.
-- Corrige a Cidade Cidadã no padrão da Expedição (0346): excluir o perfil só deixa a sessão sem autor,
-- ninguém apaga sessão, e o pedagogo da escola continua vendo e cuidando das turmas da escola.
alter table public.cidade_sessoes alter column autor_id drop not null;
alter table public.cidade_sessoes drop constraint if exists cidade_sessoes_autor_id_fkey;
alter table public.cidade_sessoes add constraint cidade_sessoes_autor_id_fkey foreign key (autor_id) references public.perfis(id) on delete set null;
revoke delete on public.cidade_sessoes from authenticated;

create or replace function public.cidade_pode(p_turma uuid, p_autor uuid) returns boolean language sql stable security definer set search_path = public as $$
  select p_autor = auth.uid()
    or exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null and eh_pedagogo_da(t.escola_id))
$$;
revoke execute on function public.cidade_pode(uuid, uuid) from public, anon;
grant execute on function public.cidade_pode(uuid, uuid) to authenticated;

drop policy if exists cidade_sessao_dono on public.cidade_sessoes;
drop policy if exists cidade_sessao_ver on public.cidade_sessoes;
create policy cidade_sessao_ver on public.cidade_sessoes for select to authenticated using (public.cidade_pode(turma_id, autor_id));
drop policy if exists cidade_sessao_criar on public.cidade_sessoes;
create policy cidade_sessao_criar on public.cidade_sessoes for insert to authenticated
  with check (autor_id = auth.uid() and (public.dona_da_turma(turma_id) or public.eh_admin()
    or exists (select 1 from public.vinculos v where v.turma_id = cidade_sessoes.turma_id and v.professor_id = auth.uid())
    or exists (select 1 from public.turmas t where t.id = cidade_sessoes.turma_id and t.dono_id is null and public.eh_pedagogo_da(t.escola_id))));
drop policy if exists cidade_sessao_mudar on public.cidade_sessoes;
create policy cidade_sessao_mudar on public.cidade_sessoes for update to authenticated
  using (public.cidade_pode(turma_id, autor_id)) with check (public.cidade_pode(turma_id, autor_id));
drop policy if exists cidade_participante_dono on public.cidade_participantes;
create policy cidade_participante_dono on public.cidade_participantes for select to authenticated
  using (exists (select 1 from public.cidade_sessoes s where s.id = sessao_id and public.cidade_pode(s.turma_id, s.autor_id)));

create or replace function public.cidade_link_individual(p_sessao uuid, p_aluno uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare tk uuid;
begin
  if not exists (select 1 from cidade_sessoes s join alunos a on a.turma_id = s.turma_id and a.id = p_aluno where s.id = p_sessao and cidade_pode(s.turma_id, s.autor_id)) then raise exception 'Sessão não encontrada.'; end if;
  insert into cidade_participantes (sessao_id, aluno_id) values (p_sessao, p_aluno) on conflict (sessao_id, aluno_id) do nothing;
  select token into tk from cidade_participantes where sessao_id = p_sessao and aluno_id = p_aluno;
  return tk;
end $$;
