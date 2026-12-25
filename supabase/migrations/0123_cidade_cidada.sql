-- DUCAI 0123 (pedidos do usuário, 22/12 e 25/12/2026): Cidade Cidadã, nível 1.
-- O professor abre uma sessão para uma turma e compartilha o link. O aluno entra com primeiro e último nome, sem login:
-- recebe só um código daquela participação. A pontuação é gamificação: não vira nota.
create table if not exists public.cidade_sessoes (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  turma_id uuid not null references public.turmas(id) on delete cascade,
  codigo text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
  nivel int not null default 1 check (nivel = 1),
  situacao text not null default 'ativa' check (situacao in ('ativa', 'pausada', 'encerrada')),
  ranking text not null default 'professor' check (ranking in ('professor', 'individual', 'publico')),
  expira_em timestamptz not null default now() + interval '7 days',
  criado_em timestamptz not null default now());
create table if not exists public.cidade_participantes (
  id uuid primary key default gen_random_uuid(),
  sessao_id uuid not null references public.cidade_sessoes(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  missoes jsonb not null default '{}', descobertas int[] not null default '{}', lixo int[] not null default '{}',
  pontos int not null default 0 check (pontos between 0 and 1000),
  entrou_em timestamptz, visto_em timestamptz, concluido_em timestamptz,
  unique (sessao_id, aluno_id));
alter table public.cidade_sessoes enable row level security;
alter table public.cidade_participantes enable row level security;
drop policy if exists cidade_sessao_dono on public.cidade_sessoes;
create policy cidade_sessao_dono on public.cidade_sessoes for all to authenticated using (autor_id = auth.uid())
  with check (autor_id = auth.uid() and (public.dona_da_turma(turma_id) or public.eh_admin()
    or exists (select 1 from public.vinculos v where v.turma_id = cidade_sessoes.turma_id and v.professor_id = auth.uid())
    or exists (select 1 from public.turmas t where t.id = cidade_sessoes.turma_id and t.dono_id is null and public.eh_pedagogo_da(t.escola_id))));
drop policy if exists cidade_participante_dono on public.cidade_participantes;
create policy cidade_participante_dono on public.cidade_participantes for select to authenticated
  using (exists (select 1 from public.cidade_sessoes s where s.id = sessao_id and s.autor_id = auth.uid()));
revoke all on public.cidade_sessoes, public.cidade_participantes from anon, authenticated;
grant select, insert, update, delete on public.cidade_sessoes to authenticated;
grant select on public.cidade_participantes to authenticated;

create or replace function public.cidade_simples(t text) returns text language sql immutable set search_path = public as $$
  select btrim(regexp_replace(translate(lower(coalesce(t, '')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'), '[^a-z]+', ' ', 'g'))
$$;

-- Estado devolvido ao aluno: só o que é dele
create or replace function public.cidade_estado(p_token uuid) returns json language sql stable security definer set search_path = public as $$
  select json_build_object('token', p.token, 'aluno', split_part(btrim(a.nome), ' ', 1), 'turma', t.nome,
    'situacao', case when s.expira_em < now() then 'encerrada' else s.situacao end,
    'missoes', p.missoes, 'descobertas', p.descobertas, 'lixo', p.lixo, 'pontos', p.pontos,
    'ranking', case s.ranking
      when 'publico' then (select json_agg(json_build_object('nome', r.nome, 'pontos', r.pontos) order by r.pontos desc, r.nome)
        from (select split_part(btrim(a2.nome), ' ', 1) as nome, p2.pontos from cidade_participantes p2 join alunos a2 on a2.id = p2.aluno_id
          where p2.sessao_id = s.id and p2.entrou_em is not null order by p2.pontos desc limit 40) r) end,
    'posicao', case when s.ranking = 'individual' then (select count(*) + 1 from cidade_participantes p2 where p2.sessao_id = s.id and p2.pontos > p.pontos) end)
  from cidade_participantes p join cidade_sessoes s on s.id = p.sessao_id join alunos a on a.id = p.aluno_id join turmas t on t.id = s.turma_id
  where p.token = p_token
$$;

-- Nome do jogo na tela de entrada: só a turma, nunca a lista de alunos
create or replace function public.cidade_sessao(p_codigo text) returns json language sql stable security definer set search_path = public as $$
  select json_build_object('turma', t.nome, 'aberta', s.situacao <> 'encerrada' and s.expira_em > now())
  from cidade_sessoes s join turmas t on t.id = s.turma_id where s.codigo = lower(btrim(p_codigo))
$$;

create or replace function public.cidade_entrar(p_codigo text, p_primeiro text, p_ultimo text) returns json language plpgsql security definer set search_path = public as $$
declare s cidade_sessoes; ids uuid[]; tk uuid; pri text := split_part(cidade_simples(p_primeiro), ' ', 1); ult text;
begin
  select * into s from cidade_sessoes where codigo = lower(btrim(p_codigo));
  if s.id is null or s.situacao = 'encerrada' or s.expira_em < now() then raise exception 'Esta sessão não está aberta. Fale com o professor.'; end if;
  ult := regexp_replace(cidade_simples(p_ultimo), '^.* ', '');
  if pri = '' or ult = '' then raise exception 'Digite o primeiro e o último nome.'; end if;
  select array_agg(id) into ids from alunos where turma_id = s.turma_id and ativo
    and split_part(cidade_simples(nome), ' ', 1) = pri and regexp_replace(cidade_simples(nome), '^.* ', '') = ult;
  if ids is null then raise exception 'Não encontrei esse nome na turma. Confira a escrita ou fale com o professor.'; end if;
  if array_length(ids, 1) > 1 then raise exception 'Há dois colegas com esse nome. Peça ao professor o seu link individual.'; end if;
  insert into cidade_participantes (sessao_id, aluno_id) values (s.id, ids[1]) on conflict (sessao_id, aluno_id) do nothing;
  update cidade_participantes set entrou_em = coalesce(entrou_em, now()), visto_em = now() where sessao_id = s.id and aluno_id = ids[1] returning token into tk;
  return cidade_estado(tk);
end $$;

-- Grava o avanço. O que já foi respondido não muda (não dá para refazer a missão para ganhar mais). Pontos calculados aqui:
-- decisões 60 x 10 = 600; missões 25 x 10 = 250 (20 com dica); descobertas 10 x 10 = 100; lixo recolhido 10 x 5 = 50.
create or replace function public.cidade_salvar(p_token uuid, p_missoes jsonb default '{}', p_descobertas int[] default '{}', p_lixo int[] default '{}') returns json language plpgsql security definer set search_path = public as $$
declare p cidade_participantes; s cidade_sessoes; novas jsonb; m jsonb; d int[]; l int[]; total int; n int;
begin
  select * into p from cidade_participantes where token = p_token for update;
  if p.id is null then raise exception 'Participação não encontrada. Entre novamente.'; end if;
  select * into s from cidade_sessoes where id = p.sessao_id;
  update cidade_participantes set visto_em = now(), entrou_em = coalesce(entrou_em, now()) where id = p.id;
  if s.situacao <> 'ativa' or s.expira_em < now() then return cidade_estado(p_token); end if;
  select coalesce(jsonb_object_agg(key, jsonb_build_object('a', coalesce(value ->> 'a', '') = 'true', 'd', coalesce(value ->> 'd', '') = 'true')), '{}') into novas
    from jsonb_each(case when jsonb_typeof(p_missoes) = 'object' then p_missoes else '{}' end) where key ~ '^([1-9]|10)$' and jsonb_typeof(value) = 'object';
  m := novas || p.missoes;
  d := array(select distinct x from unnest(p.descobertas || coalesce(p_descobertas, '{}')) x where x between 1 and 10);
  l := array(select distinct x from unnest(p.lixo || coalesce(p_lixo, '{}')) x where x between 1 and 5);
  select count(*), coalesce(sum(case when value ->> 'a' = 'true' then 60 else 0 end + case when value ->> 'd' = 'true' then 20 else 25 end), 0) into n, total from jsonb_each(m);
  total := least(1000, total + 10 * cardinality(d) + 10 * cardinality(l));
  update cidade_participantes set missoes = m, descobertas = d, lixo = l, pontos = total,
    concluido_em = coalesce(concluido_em, case when n = 10 then now() end) where id = p.id;
  return cidade_estado(p_token);
end $$;

-- Link individual (dois colegas com o mesmo nome): só o dono da sessão gera
create or replace function public.cidade_link_individual(p_sessao uuid, p_aluno uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare tk uuid;
begin
  if not exists (select 1 from cidade_sessoes s join alunos a on a.turma_id = s.turma_id and a.id = p_aluno where s.id = p_sessao and s.autor_id = auth.uid()) then raise exception 'Sessão não encontrada.'; end if;
  insert into cidade_participantes (sessao_id, aluno_id) values (p_sessao, p_aluno) on conflict (sessao_id, aluno_id) do nothing;
  select token into tk from cidade_participantes where sessao_id = p_sessao and aluno_id = p_aluno;
  return tk;
end $$;
revoke execute on function public.cidade_link_individual(uuid, uuid) from public, anon;
grant execute on function public.cidade_link_individual(uuid, uuid) to authenticated;

revoke execute on function public.cidade_estado(uuid), public.cidade_sessao(text), public.cidade_entrar(text, text, text), public.cidade_salvar(uuid, jsonb, int[], int[]), public.cidade_simples(text) from public, anon, authenticated;
grant execute on function public.cidade_sessao(text), public.cidade_entrar(text, text, text), public.cidade_salvar(uuid, jsonb, int[], int[]) to anon, authenticated;
