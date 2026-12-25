-- DUCAI 0355 (pedido do usuário, 25/12/2026): Feira da Cidade, missões de Matemática do 6º ao 9º ano.
-- Gravação mínima: uma linha por sessão e uma por estudante; as respostas cabem em 10 caracteres ('1' certa, '0' errada, '-' sem resposta).
-- Os números de cada missão são sorteados no aparelho. Sem permissão de apagar; a saída do profissional não apaga nada.
create table if not exists public.feira_sessoes (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid default auth.uid() references public.perfis(id) on delete set null,
  turma_id uuid not null references public.turmas(id) on delete cascade,
  codigo text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 8),
  ano smallint not null check (ano between 6 and 9),
  tri smallint not null check (tri between 1 and 3),
  situacao text not null default 'ativa' check (situacao in ('ativa', 'encerrada')),
  expira_em timestamptz not null default now() + interval '7 days',
  criado_em timestamptz not null default now());
create index if not exists feira_sessoes_turma on public.feira_sessoes (turma_id);
create table if not exists public.feira_participantes (
  id uuid primary key default gen_random_uuid(),
  sessao_id uuid not null references public.feira_sessoes(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  feitas text not null default '----------' check (feitas ~ '^[01-]{10}$'),
  entrou_em timestamptz, visto_em timestamptz,
  unique (sessao_id, aluno_id));
alter table public.feira_sessoes enable row level security;
alter table public.feira_participantes enable row level security;

-- Vê: quem criou, o pedagogo da escola e o professor de Matemática da turma
create or replace function public.feira_pode(p_turma uuid, p_autor uuid) returns boolean language sql stable security definer set search_path = public as $$
  select p_autor = auth.uid()
    or exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null and eh_pedagogo_da(t.escola_id))
    or exists (select 1 from vinculos v join componentes c on c.id = v.componente_id where v.turma_id = p_turma and v.professor_id = auth.uid() and c.codigo = 'MA')
$$;
drop policy if exists feira_sessao_ver on public.feira_sessoes;
create policy feira_sessao_ver on public.feira_sessoes for select to authenticated using (public.feira_pode(turma_id, autor_id));
drop policy if exists feira_sessao_criar on public.feira_sessoes;
create policy feira_sessao_criar on public.feira_sessoes for insert to authenticated
  with check (autor_id = auth.uid() and (public.dona_da_turma(turma_id) or public.eh_admin()
    or exists (select 1 from public.vinculos v where v.turma_id = feira_sessoes.turma_id and v.professor_id = auth.uid())
    or exists (select 1 from public.turmas t where t.id = feira_sessoes.turma_id and t.dono_id is null and public.eh_pedagogo_da(t.escola_id))));
drop policy if exists feira_sessao_mudar on public.feira_sessoes;
create policy feira_sessao_mudar on public.feira_sessoes for update to authenticated
  using (public.feira_pode(turma_id, autor_id)) with check (public.feira_pode(turma_id, autor_id));
drop policy if exists feira_participante_ver on public.feira_participantes;
create policy feira_participante_ver on public.feira_participantes for select to authenticated
  using (exists (select 1 from public.feira_sessoes s where s.id = sessao_id and public.feira_pode(s.turma_id, s.autor_id)));
revoke all on public.feira_sessoes, public.feira_participantes from anon, authenticated;
grant select, insert on public.feira_sessoes to authenticated;
grant update (situacao) on public.feira_sessoes to authenticated;
grant select (id, sessao_id, aluno_id, feitas, entrou_em, visto_em) on public.feira_participantes to authenticated;

create or replace function public.feira_estado(p_token uuid) returns json language sql stable security definer set search_path = public as $$
  select json_build_object('token', p.token, 'semente', p.id, 'aluno', split_part(btrim(a.nome), ' ', 1), 'turma', t.nome, 'ano', s.ano, 'tri', s.tri,
    'aberta', s.situacao = 'ativa' and s.expira_em > now(), 'feitas', p.feitas)
  from feira_participantes p join feira_sessoes s on s.id = p.sessao_id join alunos a on a.id = p.aluno_id join turmas t on t.id = s.turma_id
  where p.token = p_token
$$;
create or replace function public.feira_entrar(p_codigo text, p_primeiro text, p_ultimo text) returns json language plpgsql security definer set search_path = public as $$
declare s feira_sessoes; ids uuid[]; tk uuid; pri text := split_part(cidade_simples(p_primeiro), ' ', 1); ult text;
begin
  select * into s from feira_sessoes where codigo = lower(btrim(p_codigo));
  if s.id is null or s.situacao = 'encerrada' or s.expira_em < now() then raise exception 'Esta sessão não está aberta. Fale com o professor.'; end if;
  ult := regexp_replace(cidade_simples(p_ultimo), '^.* ', '');
  if pri = '' or ult = '' then raise exception 'Digite o primeiro e o último nome.'; end if;
  select array_agg(id) into ids from alunos where turma_id = s.turma_id and ativo
    and split_part(cidade_simples(nome), ' ', 1) = pri and regexp_replace(cidade_simples(nome), '^.* ', '') = ult;
  if ids is null then raise exception 'Não encontrei esse nome na turma. Confira a escrita ou fale com o professor.'; end if;
  if array_length(ids, 1) > 1 then raise exception 'Há dois colegas com esse nome. Peça ao professor o seu link individual.'; end if;
  insert into feira_participantes (sessao_id, aluno_id) values (s.id, ids[1]) on conflict (sessao_id, aluno_id) do nothing;
  update feira_participantes set entrou_em = coalesce(entrou_em, now()), visto_em = now() where sessao_id = s.id and aluno_id = ids[1] returning token into tk;
  return feira_estado(tk);
end $$;
-- O que já foi respondido não muda; só entra com a sessão aberta
create or replace function public.feira_salvar(p_token uuid, p_feitas text default '----------') returns json language plpgsql security definer set search_path = public as $$
declare p feira_participantes;
begin
  select * into p from feira_participantes where token = p_token for update;
  if p.id is null then raise exception 'Participação não encontrada. Entre novamente.'; end if;
  if p_feitas ~ '^[01-]{10}$' and exists (select 1 from feira_sessoes s where s.id = p.sessao_id and s.situacao = 'ativa' and s.expira_em > now()) then
    update feira_participantes set entrou_em = coalesce(entrou_em, now()), visto_em = now(),
      feitas = (select string_agg(case when substr(p.feitas, i, 1) = '-' then substr(p_feitas, i, 1) else substr(p.feitas, i, 1) end, '' order by i) from generate_series(1, 10) i)
      where id = p.id;
  end if;
  return feira_estado(p_token);
end $$;
create or replace function public.feira_link_individual(p_sessao uuid, p_aluno uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare tk uuid;
begin
  if not exists (select 1 from feira_sessoes s join alunos a on a.turma_id = s.turma_id and a.id = p_aluno where s.id = p_sessao and feira_pode(s.turma_id, s.autor_id)) then raise exception 'Sessão não encontrada.'; end if;
  insert into feira_participantes (sessao_id, aluno_id) values (p_sessao, p_aluno) on conflict (sessao_id, aluno_id) do nothing;
  select token into tk from feira_participantes where sessao_id = p_sessao and aluno_id = p_aluno;
  return tk;
end $$;
revoke execute on function public.feira_pode(uuid, uuid), public.feira_estado(uuid), public.feira_entrar(text, text, text), public.feira_salvar(uuid, text), public.feira_link_individual(uuid, uuid) from public, anon, authenticated;
grant execute on function public.feira_pode(uuid, uuid), public.feira_link_individual(uuid, uuid) to authenticated;
grant execute on function public.feira_entrar(text, text, text), public.feira_salvar(uuid, text) to anon, authenticated;
