-- DUCAI 0356 (pedido do usuário, 25/12/2026): a Feira da Cidade entra pelo código do aluno, como as demais atividades (0353).
alter table public.feira_participantes add column if not exists aparelho text, add column if not exists bloqueios int not null default 0;
grant select (aparelho, bloqueios) on public.feira_participantes to authenticated;

create or replace function public.feira_entrar_codigo(p_codigo text, p_aluno text, p_aparelho text) returns json language plpgsql security definer set search_path = public as $$
declare s feira_sessoes; a uuid; p feira_participantes; ap text := nullif(left(btrim(p_aparelho), 40), '');
begin
  select * into s from feira_sessoes where codigo = lower(btrim(p_codigo));
  if s.id is null or s.situacao = 'encerrada' or s.expira_em < now() then raise exception 'Esta sessão não está aberta. Fale com o professor.'; end if;
  a := aluno_por_codigo(s.turma_id, p_aluno);
  if a is null or ap is null then raise exception 'Código não encontrado nesta turma. Confira ou peça ao professor.'; end if;
  insert into feira_participantes (sessao_id, aluno_id) values (s.id, a) on conflict (sessao_id, aluno_id) do nothing;
  select * into p from feira_participantes where sessao_id = s.id and aluno_id = a for update;
  if p.aparelho is not null and p.aparelho <> ap then
    update feira_participantes set bloqueios = bloqueios + 1 where id = p.id; -- devolve o erro sem desfazer a contagem
    return json_build_object('erro', 'Este código já está em uso em outro aparelho. Chame o professor.');
  end if;
  update feira_participantes set aparelho = ap, entrou_em = coalesce(entrou_em, now()), visto_em = now() where id = p.id;
  return feira_estado(p.token);
end $$;

create or replace function public.liberar_aparelho(p_tipo text, p_sessao uuid, p_aluno uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_tipo = 'cidade' and exists (select 1 from cidade_sessoes s where s.id = p_sessao and (s.autor_id = auth.uid() or cuida_da_turma(s.turma_id))) then
    update cidade_participantes set aparelho = null, bloqueios = 0 where sessao_id = p_sessao and aluno_id = p_aluno;
  elsif p_tipo = 'expedicao' and exists (select 1 from expedicao_sessoes s where s.id = p_sessao and expedicao_pode(s.turma_id, s.autor_id)) then
    update expedicao_participantes set aparelho = null, bloqueios = 0 where sessao_id = p_sessao and aluno_id = p_aluno;
  elsif p_tipo = 'feira' and exists (select 1 from feira_sessoes s where s.id = p_sessao and feira_pode(s.turma_id, s.autor_id)) then
    update feira_participantes set aparelho = null, bloqueios = 0 where sessao_id = p_sessao and aluno_id = p_aluno;
  else raise exception 'Sessão não encontrada.'; end if;
end $$;

revoke execute on function public.feira_entrar_codigo(text, text, text) from public, anon, authenticated;
grant execute on function public.feira_entrar_codigo(text, text, text) to anon, authenticated;
drop function if exists public.feira_entrar(text, text, text);
