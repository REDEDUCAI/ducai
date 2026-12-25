-- DUCAI 0348 (pedido do usuário, 25/12/2026): Expedição, caça ao tesouro (inclusive a criada pelo professor) e Minha cidade.
alter table public.expedicao_sessoes add column if not exists caca jsonb not null default '[]' check (jsonb_typeof(caca) = 'array' and pg_column_size(caca) < 6000);
alter table public.expedicao_participantes add column if not exists extras jsonb not null default '{}';

create or replace function public.expedicao_estado(p_token uuid) returns json language sql stable security definer set search_path = public as $$
  select json_build_object('token', p.token, 'aluno', split_part(btrim(a.nome), ' ', 1), 'turma', t.nome, 'ano', s.ano, 'tri', s.tri,
    'situacao', case when s.expira_em < now() then 'encerrada' else s.situacao end, 'missoes', p.missoes, 'pontos', p.pontos,
    'caca', s.caca, 'extras', p.extras)
  from expedicao_participantes p join expedicao_sessoes s on s.id = p.sessao_id join alunos a on a.id = p.aluno_id join turmas t on t.id = s.turma_id
  where p.token = p_token
$$;

-- Grava só o que é do próprio aluno: tesouros achados ("caca") e a cidade desenhada ("cidade")
create or replace function public.expedicao_extra(p_token uuid, p_chave text, p_valor jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_chave not in ('caca', 'cidade') or pg_column_size(p_valor) > 6000 then raise exception 'Dados inválidos.'; end if;
  update expedicao_participantes p set extras = p.extras || jsonb_build_object(p_chave, p_valor), visto_em = now()
    from expedicao_sessoes s where p.token = p_token and s.id = p.sessao_id and s.situacao = 'ativa' and s.expira_em > now();
end $$;
revoke execute on function public.expedicao_extra(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.expedicao_extra(uuid, text, jsonb) to anon, authenticated;
