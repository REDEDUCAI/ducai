-- DUCAI 0357 (pedido do usuário, 25/12/2026): Redação do Jornal, atividade de Língua Portuguesa do 6º ao 9º ano.
-- Usa as mesmas tabelas e a mesma entrada por código da Feira (0355/0356); a coluna "jogo" separa as duas. Não apaga nada.
alter table public.feira_sessoes add column if not exists jogo text not null default 'feira' check (jogo in ('feira', 'jornal'));

-- Vê: quem criou, o pedagogo da escola e o professor do componente da atividade na turma (Matemática ou Língua Portuguesa)
create or replace function public.feira_pode_jogo(p_turma uuid, p_autor uuid, p_jogo text) returns boolean language sql stable security definer set search_path = public as $$
  select p_autor = auth.uid()
    or exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null and eh_pedagogo_da(t.escola_id))
    or exists (select 1 from vinculos v join componentes c on c.id = v.componente_id where v.turma_id = p_turma and v.professor_id = auth.uid()
      and c.codigo = case p_jogo when 'jornal' then 'LP' else 'MA' end)
$$;
drop policy if exists feira_sessao_ver on public.feira_sessoes;
create policy feira_sessao_ver on public.feira_sessoes for select to authenticated using (public.feira_pode_jogo(turma_id, autor_id, jogo));
drop policy if exists feira_sessao_mudar on public.feira_sessoes;
create policy feira_sessao_mudar on public.feira_sessoes for update to authenticated
  using (public.feira_pode_jogo(turma_id, autor_id, jogo)) with check (public.feira_pode_jogo(turma_id, autor_id, jogo));
drop policy if exists feira_participante_ver on public.feira_participantes;
create policy feira_participante_ver on public.feira_participantes for select to authenticated
  using (exists (select 1 from public.feira_sessoes s where s.id = sessao_id and public.feira_pode_jogo(s.turma_id, s.autor_id, s.jogo)));

create or replace function public.feira_estado(p_token uuid) returns json language sql stable security definer set search_path = public as $$
  select json_build_object('token', p.token, 'semente', p.id, 'aluno', split_part(btrim(a.nome), ' ', 1), 'turma', t.nome, 'ano', s.ano, 'tri', s.tri, 'jogo', s.jogo,
    'aberta', s.situacao = 'ativa' and s.expira_em > now(), 'feitas', p.feitas)
  from feira_participantes p join feira_sessoes s on s.id = p.sessao_id join alunos a on a.id = p.aluno_id join turmas t on t.id = s.turma_id
  where p.token = p_token
$$;
create or replace function public.feira_link_individual(p_sessao uuid, p_aluno uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare tk uuid;
begin
  if not exists (select 1 from feira_sessoes s join alunos a on a.turma_id = s.turma_id and a.id = p_aluno where s.id = p_sessao and feira_pode_jogo(s.turma_id, s.autor_id, s.jogo)) then raise exception 'Sessão não encontrada.'; end if;
  insert into feira_participantes (sessao_id, aluno_id) values (p_sessao, p_aluno) on conflict (sessao_id, aluno_id) do nothing;
  select token into tk from feira_participantes where sessao_id = p_sessao and aluno_id = p_aluno;
  return tk;
end $$;
create or replace function public.liberar_aparelho(p_tipo text, p_sessao uuid, p_aluno uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_tipo = 'cidade' and exists (select 1 from cidade_sessoes s where s.id = p_sessao and (s.autor_id = auth.uid() or cuida_da_turma(s.turma_id))) then
    update cidade_participantes set aparelho = null, bloqueios = 0 where sessao_id = p_sessao and aluno_id = p_aluno;
  elsif p_tipo = 'expedicao' and exists (select 1 from expedicao_sessoes s where s.id = p_sessao and expedicao_pode(s.turma_id, s.autor_id)) then
    update expedicao_participantes set aparelho = null, bloqueios = 0 where sessao_id = p_sessao and aluno_id = p_aluno;
  elsif p_tipo = 'feira' and exists (select 1 from feira_sessoes s where s.id = p_sessao and feira_pode_jogo(s.turma_id, s.autor_id, s.jogo)) then
    update feira_participantes set aparelho = null, bloqueios = 0 where sessao_id = p_sessao and aluno_id = p_aluno;
  else raise exception 'Sessão não encontrada.'; end if;
end $$;
drop function if exists public.feira_pode(uuid, uuid);
revoke execute on function public.feira_pode_jogo(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.feira_pode_jogo(uuid, uuid, text) to authenticated;
