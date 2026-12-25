-- DUCAI 0362 (pedido do usuário, 25/12/2026): Trilha de Retomada, rodada curta com o que o aluno errou. Não apaga nada.
-- Feira, Jornal, Máquina do Tempo e Laboratório: registro na posição da questão original. Só a primeira resposta vale.
alter table public.feira_participantes add column if not exists retomada text not null default '----------' check (retomada ~ '^[01-]{10}$');
grant select (retomada) on public.feira_participantes to authenticated;

create or replace function public.feira_estado(p_token uuid) returns json language sql stable security definer set search_path = public as $$
  select json_build_object('token', p.token, 'semente', p.id, 'aluno', split_part(btrim(a.nome), ' ', 1), 'turma', t.nome, 'ano', s.ano, 'tri', s.tri, 'jogo', s.jogo,
    'aberta', s.situacao = 'ativa' and s.expira_em > now(), 'feitas', p.feitas, 'retomada', p.retomada)
  from feira_participantes p join feira_sessoes s on s.id = p.sessao_id join alunos a on a.id = p.aluno_id join turmas t on t.id = s.turma_id
  where p.token = p_token
$$;

drop function if exists public.feira_salvar(uuid, text);
create or replace function public.feira_salvar(p_token uuid, p_feitas text default '----------', p_retomada text default '----------') returns json language plpgsql security definer set search_path = public as $$
declare p feira_participantes; f text; r text;
begin
  select * into p from feira_participantes where token = p_token for update;
  if p.id is null then raise exception 'Participação não encontrada. Entre novamente.'; end if;
  if p_feitas ~ '^[01-]{10}$' and p_retomada ~ '^[01-]{10}$' and exists (select 1 from feira_sessoes s where s.id = p.sessao_id and s.situacao = 'ativa' and s.expira_em > now()) then
    select string_agg(case when substr(p.feitas, i, 1) = '-' then substr(p_feitas, i, 1) else substr(p.feitas, i, 1) end, '' order by i) into f from generate_series(1, 10) i;
    -- retomada só depois da atividade completa, e só do que foi errado
    select string_agg(case when substr(p.retomada, i, 1) = '-' and substr(f, i, 1) = '0' and position('-' in f) = 0 then substr(p_retomada, i, 1) else substr(p.retomada, i, 1) end, '' order by i) into r from generate_series(1, 10) i;
    update feira_participantes set entrou_em = coalesce(entrou_em, now()), visto_em = now(), feitas = f, retomada = r where id = p.id;
  end if;
  return feira_estado(p_token);
end $$;
revoke execute on function public.feira_salvar(uuid, text, text) from public, anon, authenticated;
grant execute on function public.feira_salvar(uuid, text, text) to anon, authenticated;

-- Expedição: extras.retomada = { "número da missão": true/false }
create or replace function public.expedicao_extra(p_token uuid, p_chave text, p_valor jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_chave not in ('caca', 'cidade', 'rev1', 'rev2', 'rev3', 'retomada') or pg_column_size(p_valor) > 6000 then raise exception 'Dados inválidos.'; end if;
  if p_chave = 'retomada' then
    update expedicao_participantes p set visto_em = now(), extras = p.extras || jsonb_build_object('retomada',
        coalesce((select jsonb_object_agg(key, value) from jsonb_each(case when jsonb_typeof(p_valor) = 'object' then p_valor else '{}' end)
          where jsonb_typeof(value) = 'boolean' and p.missoes -> key ->> 'a' = 'false'), '{}') || coalesce(p.extras -> 'retomada', '{}'))
      from expedicao_sessoes s where p.token = p_token and s.id = p.sessao_id and s.situacao = 'ativa' and s.expira_em > now();
    return;
  end if;
  update expedicao_participantes p set extras = p.extras || jsonb_build_object(p_chave, p_valor), visto_em = now()
    from expedicao_sessoes s where p.token = p_token and s.id = p.sessao_id and s.situacao = 'ativa' and s.expira_em > now()
      and not (p_chave like 'rev%' and p.extras ? p_chave);
end $$;
