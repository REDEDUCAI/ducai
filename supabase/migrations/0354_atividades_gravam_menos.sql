-- DUCAI 0354 (regra do usuário, 25/12/2026): atividades ocupam o menos possível o servidor.
-- A consulta periódica do aluno só lê: a presença é gravada no máximo 1 vez por minuto, e a linha só é
-- travada e regravada quando há resposta ou item novo. Pontos, missões e habilidades não mudam.
create or replace function public.cidade_salvar(p_token uuid, p_missoes jsonb default '{}', p_descobertas int[] default '{}', p_lixo int[] default '{}') returns json language plpgsql security definer set search_path = public as $$
declare p cidade_participantes; s cidade_sessoes; novas jsonb; m jsonb; d int[]; l int[]; total int; n int;
begin
  select * into p from cidade_participantes where token = p_token;
  if p.id is null then raise exception 'Participação não encontrada. Entre novamente.'; end if;
  select * into s from cidade_sessoes where id = p.sessao_id;
  if p.entrou_em is null or p.visto_em is null or p.visto_em < now() - interval '55 seconds' then
    update cidade_participantes set visto_em = now(), entrou_em = coalesce(entrou_em, now()) where id = p.id;
  end if;
  if s.situacao <> 'ativa' or s.expira_em < now() then return cidade_estado(p_token); end if;
  select coalesce(jsonb_object_agg(key, jsonb_build_object('a', coalesce(value ->> 'a', '') = 'true', 'd', coalesce(value ->> 'd', '') = 'true')), '{}') into novas
    from jsonb_each(case when jsonb_typeof(p_missoes) = 'object' then p_missoes else '{}' end) where key ~ '^([1-9]|10)$' and jsonb_typeof(value) = 'object';
  -- Nada novo: responde sem gravar
  if (novas || p.missoes) = p.missoes
    and array(select x from unnest(coalesce(p_descobertas, '{}')) x where x between 1 and 10) <@ p.descobertas
    and array(select x from unnest(coalesce(p_lixo, '{}')) x where x between 1 and 5) <@ p.lixo then return cidade_estado(p_token); end if;
  select * into p from cidade_participantes where id = p.id for update;
  m := novas || p.missoes;
  d := array(select distinct x from unnest(p.descobertas || coalesce(p_descobertas, '{}')) x where x between 1 and 10);
  l := array(select distinct x from unnest(p.lixo || coalesce(p_lixo, '{}')) x where x between 1 and 5);
  select count(*), coalesce(sum(case when value ->> 'a' = 'true' then 60 else 0 end + case when value ->> 'd' = 'true' then 20 else 25 end), 0) into n, total from jsonb_each(m);
  total := least(1000, total + 10 * cardinality(d) + 10 * cardinality(l));
  update cidade_participantes set missoes = m, descobertas = d, lixo = l, pontos = total,
    concluido_em = coalesce(concluido_em, case when n = 10 then now() end) where id = p.id;
  return cidade_estado(p_token);
end $$;

create or replace function public.expedicao_salvar(p_token uuid, p_missoes jsonb default '{}') returns json language plpgsql security definer set search_path = public as $$
declare p expedicao_participantes; s expedicao_sessoes; novas jsonb; m jsonb; total int; n int;
begin
  select * into p from expedicao_participantes where token = p_token;
  if p.id is null then raise exception 'Participação não encontrada. Entre novamente.'; end if;
  select * into s from expedicao_sessoes where id = p.sessao_id;
  if p.entrou_em is null or p.visto_em is null or p.visto_em < now() - interval '55 seconds' then
    update expedicao_participantes set visto_em = now(), entrou_em = coalesce(entrou_em, now()) where id = p.id;
  end if;
  if s.situacao <> 'ativa' or s.expira_em < now() then return expedicao_estado(p_token); end if;
  select coalesce(jsonb_object_agg(key, jsonb_build_object('a', coalesce(value ->> 'a', '') = 'true', 'd', coalesce(value ->> 'd', '') = 'true')), '{}') into novas
    from jsonb_each(case when jsonb_typeof(p_missoes) = 'object' then p_missoes else '{}' end) where case when key ~ '^[1-9][0-9]?$' then key::int <= s.total else false end and jsonb_typeof(value) = 'object';
  if (novas || p.missoes) = p.missoes then return expedicao_estado(p_token); end if;
  select * into p from expedicao_participantes where id = p.id for update;
  m := novas || p.missoes;
  select count(*), coalesce(sum(case when value ->> 'a' <> 'true' then 0 when value ->> 'd' = 'true' then 70 else 100 end), 0) into n, total from jsonb_each(m);
  update expedicao_participantes set missoes = m, pontos = total, concluido_em = coalesce(concluido_em, case when n >= s.total then now() end) where id = p.id;
  return expedicao_estado(p_token);
end $$;
