-- DUCAI 0346 (pedido do usuário, 25/12/2026): DUCAI Expedição, etapa 1 (mapas; missões do 6º ano).
-- Mesmo acesso da Cidade Cidadã: código da sessão, primeiro e último nome, sem login e sem localização. A pontuação não vira nota.
-- Sem permissão de apagar, e a saída do profissional não apaga nada (autor_id vira nulo; o pedagogo da escola continua vendo).
create table if not exists public.expedicao_sessoes (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid default auth.uid() references public.perfis(id) on delete set null,
  turma_id uuid not null references public.turmas(id) on delete cascade,
  codigo text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  situacao text not null default 'ativa' check (situacao in ('ativa', 'pausada', 'encerrada')),
  expira_em timestamptz not null default now() + interval '7 days',
  criado_em timestamptz not null default now());
create table if not exists public.expedicao_participantes (
  id uuid primary key default gen_random_uuid(),
  sessao_id uuid not null references public.expedicao_sessoes(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  missoes jsonb not null default '{}',
  pontos int not null default 0 check (pontos between 0 and 600),
  entrou_em timestamptz, visto_em timestamptz, concluido_em timestamptz,
  unique (sessao_id, aluno_id));
alter table public.expedicao_sessoes enable row level security;
alter table public.expedicao_participantes enable row level security;

create or replace function public.expedicao_pode(p_turma uuid, p_autor uuid) returns boolean language sql stable security definer set search_path = public as $$
  select p_autor = auth.uid()
    or exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null and eh_pedagogo_da(t.escola_id))
$$;
drop policy if exists expedicao_sessao_ver on public.expedicao_sessoes;
create policy expedicao_sessao_ver on public.expedicao_sessoes for select to authenticated using (public.expedicao_pode(turma_id, autor_id));
drop policy if exists expedicao_sessao_criar on public.expedicao_sessoes;
create policy expedicao_sessao_criar on public.expedicao_sessoes for insert to authenticated
  with check (autor_id = auth.uid() and (public.dona_da_turma(turma_id) or public.eh_admin()
    or exists (select 1 from public.vinculos v where v.turma_id = expedicao_sessoes.turma_id and v.professor_id = auth.uid())
    or exists (select 1 from public.turmas t where t.id = expedicao_sessoes.turma_id and t.dono_id is null and public.eh_pedagogo_da(t.escola_id))));
drop policy if exists expedicao_sessao_mudar on public.expedicao_sessoes;
create policy expedicao_sessao_mudar on public.expedicao_sessoes for update to authenticated
  using (public.expedicao_pode(turma_id, autor_id)) with check (public.expedicao_pode(turma_id, autor_id));
drop policy if exists expedicao_participante_ver on public.expedicao_participantes;
create policy expedicao_participante_ver on public.expedicao_participantes for select to authenticated
  using (exists (select 1 from public.expedicao_sessoes s where s.id = sessao_id and public.expedicao_pode(s.turma_id, s.autor_id)));
revoke all on public.expedicao_sessoes, public.expedicao_participantes from anon, authenticated;
grant select, insert on public.expedicao_sessoes to authenticated;
grant update (situacao) on public.expedicao_sessoes to authenticated;
grant select on public.expedicao_participantes to authenticated;

create or replace function public.expedicao_estado(p_token uuid) returns json language sql stable security definer set search_path = public as $$
  select json_build_object('token', p.token, 'aluno', split_part(btrim(a.nome), ' ', 1), 'turma', t.nome,
    'situacao', case when s.expira_em < now() then 'encerrada' else s.situacao end, 'missoes', p.missoes, 'pontos', p.pontos)
  from expedicao_participantes p join expedicao_sessoes s on s.id = p.sessao_id join alunos a on a.id = p.aluno_id join turmas t on t.id = s.turma_id
  where p.token = p_token
$$;
create or replace function public.expedicao_sessao(p_codigo text) returns json language sql stable security definer set search_path = public as $$
  select json_build_object('turma', t.nome, 'aberta', s.situacao <> 'encerrada' and s.expira_em > now())
  from expedicao_sessoes s join turmas t on t.id = s.turma_id where s.codigo = lower(btrim(p_codigo))
$$;
create or replace function public.expedicao_entrar(p_codigo text, p_primeiro text, p_ultimo text) returns json language plpgsql security definer set search_path = public as $$
declare s expedicao_sessoes; ids uuid[]; tk uuid; pri text := split_part(cidade_simples(p_primeiro), ' ', 1); ult text;
begin
  select * into s from expedicao_sessoes where codigo = lower(btrim(p_codigo));
  if s.id is null or s.situacao = 'encerrada' or s.expira_em < now() then raise exception 'Esta sessão não está aberta. Fale com o professor.'; end if;
  ult := regexp_replace(cidade_simples(p_ultimo), '^.* ', '');
  if pri = '' or ult = '' then raise exception 'Digite o primeiro e o último nome.'; end if;
  select array_agg(id) into ids from alunos where turma_id = s.turma_id and ativo
    and split_part(cidade_simples(nome), ' ', 1) = pri and regexp_replace(cidade_simples(nome), '^.* ', '') = ult;
  if ids is null then raise exception 'Não encontrei esse nome na turma. Confira a escrita ou fale com o professor.'; end if;
  if array_length(ids, 1) > 1 then raise exception 'Há dois colegas com esse nome. Peça ao professor o seu link individual.'; end if;
  insert into expedicao_participantes (sessao_id, aluno_id) values (s.id, ids[1]) on conflict (sessao_id, aluno_id) do nothing;
  update expedicao_participantes set entrou_em = coalesce(entrou_em, now()), visto_em = now() where sessao_id = s.id and aluno_id = ids[1] returning token into tk;
  return expedicao_estado(tk);
end $$;
-- O que já foi respondido não muda. Certa sem dica = 100; certa com dica = 70; errada = 0.
create or replace function public.expedicao_salvar(p_token uuid, p_missoes jsonb default '{}') returns json language plpgsql security definer set search_path = public as $$
declare p expedicao_participantes; s expedicao_sessoes; novas jsonb; m jsonb; total int; n int;
begin
  select * into p from expedicao_participantes where token = p_token for update;
  if p.id is null then raise exception 'Participação não encontrada. Entre novamente.'; end if;
  select * into s from expedicao_sessoes where id = p.sessao_id;
  update expedicao_participantes set visto_em = now(), entrou_em = coalesce(entrou_em, now()) where id = p.id;
  if s.situacao <> 'ativa' or s.expira_em < now() then return expedicao_estado(p_token); end if;
  select coalesce(jsonb_object_agg(key, jsonb_build_object('a', coalesce(value ->> 'a', '') = 'true', 'd', coalesce(value ->> 'd', '') = 'true')), '{}') into novas
    from jsonb_each(case when jsonb_typeof(p_missoes) = 'object' then p_missoes else '{}' end) where key ~ '^[1-6]$' and jsonb_typeof(value) = 'object';
  m := novas || p.missoes;
  select count(*), coalesce(sum(case when value ->> 'a' <> 'true' then 0 when value ->> 'd' = 'true' then 70 else 100 end), 0) into n, total from jsonb_each(m);
  update expedicao_participantes set missoes = m, pontos = total, concluido_em = coalesce(concluido_em, case when n = 6 then now() end) where id = p.id;
  return expedicao_estado(p_token);
end $$;
create or replace function public.expedicao_link_individual(p_sessao uuid, p_aluno uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare tk uuid;
begin
  if not exists (select 1 from expedicao_sessoes s join alunos a on a.turma_id = s.turma_id and a.id = p_aluno where s.id = p_sessao and expedicao_pode(s.turma_id, s.autor_id)) then raise exception 'Sessão não encontrada.'; end if;
  insert into expedicao_participantes (sessao_id, aluno_id) values (p_sessao, p_aluno) on conflict (sessao_id, aluno_id) do nothing;
  select token into tk from expedicao_participantes where sessao_id = p_sessao and aluno_id = p_aluno;
  return tk;
end $$;
revoke execute on function public.expedicao_pode(uuid, uuid), public.expedicao_estado(uuid), public.expedicao_sessao(text), public.expedicao_entrar(text, text, text), public.expedicao_salvar(uuid, jsonb), public.expedicao_link_individual(uuid, uuid) from public, anon, authenticated;
grant execute on function public.expedicao_pode(uuid, uuid), public.expedicao_link_individual(uuid, uuid) to authenticated;
grant execute on function public.expedicao_sessao(text), public.expedicao_entrar(text, text, text), public.expedicao_salvar(uuid, jsonb) to anon, authenticated;
