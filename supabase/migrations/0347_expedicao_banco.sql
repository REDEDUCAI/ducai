-- DUCAI 0347 (pedido do usuário, 25/12/2026): Expedição com tarefas para o ano todo. Cada sessão é de um ano (6º a 9º) e um trimestre, com 10 missões.
alter table public.expedicao_sessoes add column if not exists ano int not null default 6 check (ano between 6 and 9);
alter table public.expedicao_sessoes add column if not exists tri int not null default 2 check (tri between 1 and 3);
alter table public.expedicao_participantes drop constraint if exists expedicao_participantes_pontos_check;
alter table public.expedicao_participantes add constraint expedicao_participantes_pontos_check check (pontos between 0 and 1000);

create or replace function public.expedicao_estado(p_token uuid) returns json language sql stable security definer set search_path = public as $$
  select json_build_object('token', p.token, 'aluno', split_part(btrim(a.nome), ' ', 1), 'turma', t.nome, 'ano', s.ano, 'tri', s.tri,
    'situacao', case when s.expira_em < now() then 'encerrada' else s.situacao end, 'missoes', p.missoes, 'pontos', p.pontos)
  from expedicao_participantes p join expedicao_sessoes s on s.id = p.sessao_id join alunos a on a.id = p.aluno_id join turmas t on t.id = s.turma_id
  where p.token = p_token
$$;
create or replace function public.expedicao_salvar(p_token uuid, p_missoes jsonb default '{}') returns json language plpgsql security definer set search_path = public as $$
declare p expedicao_participantes; s expedicao_sessoes; novas jsonb; m jsonb; total int; n int;
begin
  select * into p from expedicao_participantes where token = p_token for update;
  if p.id is null then raise exception 'Participação não encontrada. Entre novamente.'; end if;
  select * into s from expedicao_sessoes where id = p.sessao_id;
  update expedicao_participantes set visto_em = now(), entrou_em = coalesce(entrou_em, now()) where id = p.id;
  if s.situacao <> 'ativa' or s.expira_em < now() then return expedicao_estado(p_token); end if;
  select coalesce(jsonb_object_agg(key, jsonb_build_object('a', coalesce(value ->> 'a', '') = 'true', 'd', coalesce(value ->> 'd', '') = 'true')), '{}') into novas
    from jsonb_each(case when jsonb_typeof(p_missoes) = 'object' then p_missoes else '{}' end) where key ~ '^([1-9]|10)$' and jsonb_typeof(value) = 'object';
  m := novas || p.missoes;
  select count(*), coalesce(sum(case when value ->> 'a' <> 'true' then 0 when value ->> 'd' = 'true' then 70 else 100 end), 0) into n, total from jsonb_each(m);
  update expedicao_participantes set missoes = m, pontos = total, concluido_em = coalesce(concluido_em, case when n = 10 then now() end) where id = p.id;
  return expedicao_estado(p_token);
end $$;
grant update (situacao) on public.expedicao_sessoes to authenticated;
