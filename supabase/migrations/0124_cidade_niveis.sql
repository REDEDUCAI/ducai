-- DUCAI 0124 (pedido do usuário, 25/12/2026): Cidade Cidadã, níveis 2 a 5. Cada sessão é de um nível; a pontuação de cada nível
-- segue a mesma conta (até 1.000) e a jornada soma a melhor pontuação do estudante em cada nível (até 5.000).
alter table public.cidade_sessoes drop constraint if exists cidade_sessoes_nivel_check;
alter table public.cidade_sessoes add constraint cidade_sessoes_nivel_check check (nivel between 1 and 5);

-- Estado devolvido ao aluno: só o que é dele
create or replace function public.cidade_estado(p_token uuid) returns json language sql stable security definer set search_path = public as $$
  select json_build_object('token', p.token, 'aluno', split_part(btrim(a.nome), ' ', 1), 'turma', t.nome, 'nivel', s.nivel,
    'jornada', (select json_object_agg(j.nivel, j.pontos) from (select s3.nivel, max(p3.pontos) as pontos from cidade_participantes p3 join cidade_sessoes s3 on s3.id = p3.sessao_id
      where p3.aluno_id = p.aluno_id and p3.entrou_em is not null group by s3.nivel) j),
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
  select json_build_object('turma', t.nome, 'nivel', s.nivel, 'aberta', s.situacao <> 'encerrada' and s.expira_em > now())
  from cidade_sessoes s join turmas t on t.id = s.turma_id where s.codigo = lower(btrim(p_codigo))
$$;

