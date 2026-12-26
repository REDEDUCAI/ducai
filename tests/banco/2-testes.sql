-- Testes das regras da DUCAI com dados fictícios: chamada, notas, paralela, recuperação, perfis e isolamento entre escolas.
\set QUIET 1
\pset tuples_only on
\pset format unaligned
create schema t; grant usage on schema t to authenticated, anon;
create table t.resultado(n serial, nome text, ok boolean, detalhe text);
grant all on t.resultado to authenticated, anon; grant usage on sequence t.resultado_n_seq to authenticated, anon;
create table t.id(k text primary key, v uuid default gen_random_uuid()); grant select on t.id to authenticated, anon;
create function t.i(text) returns uuid language sql stable as 'select v from t.id where k = $1';
-- Espera que a condição seja verdadeira
create function t.ok(p_nome text, p_ok boolean, p_det text default null) returns void language sql as 'insert into t.resultado(nome, ok, detalhe) values ($1, coalesce($2, false), $3)';
-- Espera que o comando seja recusado (erro ou nenhuma linha alterada)
create function t.recusa(p_nome text, p_sql text, p_msg text default '') returns void language plpgsql as $$
declare n int; begin
  execute p_sql; get diagnostics n = row_count;
  perform t.ok(p_nome, n = 0 and p_msg = '', 'não houve recusa');
exception when others then perform t.ok(p_nome, sqlerrm ilike '%' || p_msg || '%', sqlerrm); end $$;
create function t.aceita(p_nome text, p_sql text) returns void language plpgsql as $$
declare n int; begin
  execute p_sql; get diagnostics n = row_count; perform t.ok(p_nome, n > 0, 'nenhuma linha');
exception when others then perform t.ok(p_nome, false, sqlerrm); end $$;
create function t.conta(p_sql text) returns bigint language plpgsql as $$ declare n bigint; begin execute 'select count(*) from ' || p_sql into n; return n; end $$;
create function t.email_de(text) returns text language sql stable security definer as 'select email from auth.users where id = t.i($1)';
grant execute on all functions in schema t to authenticated, anon;

-- ===== Cenário =====
insert into t.id(k) values ('admin'), ('profA'), ('profA2'), ('profB'), ('ped'), ('sec'), ('dir'), ('coordM'), ('coordV'), ('semed'), ('solto'), ('aee'), ('t6'), ('tv'), ('tb'), ('tteste');
insert into t.id select 'marinalva', id from escolas where inep = '32073364';
insert into t.id select 'outra', id from escolas where inep = '32000001';
insert into t.id select 'rede', rede_id from escolas where inep = '32073364';
insert into t.id select 'MA', id from componentes where codigo = 'MA';
insert into t.id select 'LP', id from componentes where codigo = 'LP';
insert into auth.users(id, email, raw_user_meta_data, email_confirmed_at) select v, k || '@teste.local', jsonb_build_object('nome', k, 'funcao', 'Convite'), now() from t.id where k in ('admin','profA','profA2','profB','ped','sec','dir','coordM','coordV','semed','solto','aee');
update perfis set cpf_hash = 'ficticio-' || nome, cpf_mascara = '***', cpf_status = 'ok' where nome <> '';
update perfis set papel = 'admin' where id = t.i('admin');
update perfis set papel = 'professor', escola_id = t.i('marinalva') where id in (t.i('profA'), t.i('profA2'), t.i('sec'), t.i('dir'), t.i('coordM'), t.i('coordV'), t.i('aee'));
update perfis set papel = 'professor', escola_id = t.i('outra') where id = t.i('profB');
update perfis set papel = 'pedagogo', escola_id = t.i('marinalva') where id = t.i('ped');
update escolas set modo = 'institucional' where id = t.i('outra');
insert into escola_cargos(escola_id, codigo, nome, setor, nivel, ordem) select t.i('marinalva'), c, c, 'x', n, 99 from (values ('t_sec','secretaria'), ('t_dir','gestao'), ('t_coord','coordenacao')) x(c, n);
insert into lotacoes(perfil_id, escola_id, cargo, turnos) values (t.i('sec'), t.i('marinalva'), 't_sec', '{}'), (t.i('dir'), t.i('marinalva'), 't_dir', '{}'),
  (t.i('coordM'), t.i('marinalva'), 't_coord', '{Matutino}'), (t.i('coordV'), t.i('marinalva'), 't_coord', '{Vespertino}');
insert into lotacoes(perfil_id, escola_id, cargo) values (t.i('aee'), t.i('marinalva'), 'professor_colaborativo');
insert into semed_membros(rede_id, perfil_id, setor, nivel) values (t.i('rede'), t.i('semed'), 'Pedagógico', 'pedagogico');

-- Calendário fictício em um ano já passado: todas as datas são anteriores a hoje
delete from trimestres where rede_id = t.i('rede') and ano_letivo = 2025;
insert into trimestres(rede_id, ano_letivo, numero, inicio, fim, trava) values (t.i('rede'), 2025, 1, '2025-02-03', '2025-05-15', 'liberado'), (t.i('rede'), 2025, 2, '2025-05-19', '2025-08-29', 'liberado'), (t.i('rede'), 2025, 3, '2025-09-01', '2025-12-19', 'auto');
insert into calendario_eventos(rede_id, ano_letivo, inicio, fim, titulo, tipo) values (t.i('rede'), 2025, '2025-03-04', '2025-03-04', 'Carnaval', 'feriado'), (t.i('rede'), 2025, '2025-03-15', '2025-03-15', 'Sábado letivo', 'marco');
insert into turmas(id, escola_id, ano_letivo, nome, serie, turno) values (t.i('t6'), t.i('marinalva'), 2025, '6º A', '6º ano', 'Matutino'), (t.i('tv'), t.i('marinalva'), 2025, '7º V', '7º ano', 'Vespertino'),
  (t.i('tb'), t.i('outra'), 2025, '6º B', '6º ano', 'Matutino'), (t.i('tteste'), t.i('marinalva'), 2025, '6º TESTE', '6º ano', 'Matutino');
insert into alunos(turma_id, numero, nome) select t.i('t6'), n, 'Aluno ' || n from generate_series(1, 8) n;
insert into alunos(turma_id, numero, nome) values (t.i('tb'), 1, 'Aluno da outra escola'), (t.i('tv'), 1, 'Aluno do vespertino'), (t.i('tteste'), 1, 'Aluno de teste');
insert into t.id select 'a' || numero, id from alunos where turma_id = t.i('t6');
insert into t.id select 'ab', id from alunos where turma_id = t.i('tb');
insert into vinculos(professor_id, turma_id, componente_id) values (t.i('profA'), t.i('t6'), t.i('MA')), (t.i('profA2'), t.i('t6'), t.i('LP')), (t.i('profA'), t.i('tteste'), t.i('MA')), (t.i('profB'), t.i('tb'), t.i('MA'));
insert into alunos_laudos(aluno_id, descricao) values (t.i('a1'), 'laudo fictício'), (t.i('ab'), 'laudo fictício B');
insert into alunos_pei(aluno_id, ano_letivo, objetivos) values (t.i('a1'), 2025, 'objetivo fictício');

-- ===== Professor da turma: chamada =====
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.aceita('chamada: professor registra aula em dia letivo', $$insert into diario_aulas(turma_id, componente_id, data, aulas) values (t.i('t6'), t.i('MA'), '2025-02-10', 2)$$);
select t.aceita('chamada: professor marca falta', $$insert into diario_faltas(aula_id, aluno_id, faltas) select id, t.i('a1'), 2 from diario_aulas where turma_id = t.i('t6') and data = '2025-02-10'$$);
select t.recusa('chamada: recusa a mesma data duas vezes', $$insert into diario_aulas(turma_id, componente_id, data) values (t.i('t6'), t.i('MA'), '2025-02-10')$$, 'duplicate');
select t.recusa('chamada: recusa feriado', $$insert into diario_aulas(turma_id, componente_id, data) values (t.i('t6'), t.i('MA'), '2025-03-04')$$, 'Dia sem aula');
select t.recusa('chamada: recusa sábado comum', $$insert into diario_aulas(turma_id, componente_id, data) values (t.i('t6'), t.i('MA'), '2025-02-15')$$, 'Sábado ou domingo');
select t.aceita('chamada: aceita sábado letivo', $$insert into diario_aulas(turma_id, componente_id, data) values (t.i('t6'), t.i('MA'), '2025-03-15')$$);
select t.recusa('chamada: recusa data fora dos trimestres', $$insert into diario_aulas(turma_id, componente_id, data) values (t.i('t6'), t.i('MA'), '2025-01-10')$$, 'fora dos trimestres');
select t.recusa('chamada: recusa dia futuro', $$insert into diario_aulas(turma_id, componente_id, data) values (t.i('t6'), t.i('MA'), current_date + 30)$$, 'no dia ou depois');
select t.recusa('chamada: recusa disciplina de outro professor', $$insert into diario_aulas(turma_id, componente_id, data) values (t.i('t6'), t.i('LP'), '2025-02-11')$$, 'row-level security');
select t.recusa('chamada: recusa trimestre encerrado há mais de 7 dias', $$insert into diario_aulas(turma_id, componente_id, data) values (t.i('t6'), t.i('MA'), '2025-09-02')$$, 'está fechado');
select t.recusa('data simulada: recusada em turma comum', $$update turmas set data_simulada = '2025-09-05' where id = t.i('t6')$$);

-- ===== Notas, paralela e recuperação =====
insert into notas_avaliacoes(turma_id, componente_id, ano_letivo, trimestre, ordem, nome, valor) values (t.i('t6'), t.i('MA'), 2025, 1, 1, 'Prova', 10), (t.i('t6'), t.i('MA'), 2025, 1, 2, 'Trabalho', 12), (t.i('t6'), t.i('MA'), 2025, 1, 3, 'Seminário', 8);
select t.ok('notas: três avaliações somando 30 pontos', t.conta('notas_avaliacoes') = 3);
select t.recusa('notas: recusa passar de 30 pontos', $q$do $x$ begin insert into notas_avaliacoes(turma_id, componente_id, ano_letivo, trimestre, ordem, nome, valor) values (t.i('t6'), t.i('MA'), 2025, 1, 4, 'Extra', 1); set constraints all immediate; end $x$$q$, 'passa de');
insert into notas_lancamentos(avaliacao_id, aluno_id, nota) select av.id, a.id, av.valor * case a.numero when 1 then 0.9 else 0.5 end from notas_avaliacoes av, alunos a where a.turma_id = t.i('t6') and av.turma_id = a.turma_id and a.numero <= 4;
select t.ok('notas: soma do aluno 2 = 15', soma_lancada(t.i('a2'), t.i('t6'), t.i('MA'), 2025, 1) = 15);
select t.recusa('notas: recusa nota acima do valor', $$update notas_lancamentos set nota = 11 where aluno_id = t.i('a2') and avaliacao_id = (select id from notas_avaliacoes where nome = 'Prova')$$, '');
select t.aceita('paralela: aluno 2 tira 9 na Prova', $$insert into notas_paralela(avaliacao_id, aluno_id, nota) select id, t.i('a2'), 9 from notas_avaliacoes where nome = 'Prova'$$);
select t.ok('paralela: vale a maior (15 vira 19)', soma_lancada(t.i('a2'), t.i('t6'), t.i('MA'), 2025, 1) = 19);
select t.aceita('paralela: aluno 3 tira 1 na Prova', $$insert into notas_paralela(avaliacao_id, aluno_id, nota) select id, t.i('a3'), 1 from notas_avaliacoes where nome = 'Prova'$$);
select t.ok('paralela: nunca diminui a nota (segue 15)', soma_lancada(t.i('a3'), t.i('t6'), t.i('MA'), 2025, 1) = 15);
select t.recusa('paralela: recusa nota acima do valor', $$insert into notas_paralela(avaliacao_id, aluno_id, nota) select id, t.i('a4'), 10.5 from notas_avaliacoes where nome = 'Prova'$$, 'passa do valor');
select t.ok('alerta: alunos 3 e 4 abaixo de 60%', (select nota_baixa from alertas_diario() where turma_id = t.i('t6') and componente_id = t.i('MA')) = 2);
select t.aceita('recuperação trimestral: aluno 4 tira 18', $$insert into notas_recuperacao(turma_id, componente_id, ano_letivo, trimestre, aluno_id, nota) values (t.i('t6'), t.i('MA'), 2025, 1, t.i('a4'), 18)$$);
select t.ok('alerta: depois da recuperação só o aluno 3', (select nota_baixa from alertas_diario() where turma_id = t.i('t6') and componente_id = t.i('MA')) = 1);
select t.recusa('recuperação: aluno acima da média não faz', $$insert into notas_recuperacao(turma_id, componente_id, ano_letivo, trimestre, aluno_id, nota) values (t.i('t6'), t.i('MA'), 2025, 1, t.i('a1'), 18)$$, '');
-- ===== Corrigir lança no diário (0340) =====
reset role;
select set_config('request.jwt.claim.sub', '', false) \g /dev/null
create temp table trava_antes as select * from trimestres where ano_letivo = 2025;
update trimestres set trava = 'liberado' where ano_letivo = 2025;
insert into questoes(id, componente_id, ano, habilidade, enunciado, alternativas, correta, autor_id) values ('34000000-0000-0000-0000-0000000000aa', t.i('MA'), 6, 'EF06MA02', 'x', array['1','2','3','4'], 0, t.i('profA'));
insert into provas(id, turma_id, componente_id, titulo, tipo, trimestre, valor, questoes, criado_por) values ('34000000-0000-0000-0000-000000000001', t.i('t6'), t.i('MA'), ' prova ', 'avaliacao', 1, 5, array['34000000-0000-0000-0000-0000000000aa'::uuid], t.i('profA'));
insert into provas_alunos(prova_id, aluno_id, ordem) values ('34000000-0000-0000-0000-000000000001', t.i('a5'), '{1}');
update provas_alunos set alt_ordem = '{}' where prova_id = '34000000-0000-0000-0000-000000000001';
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select corrigir_prova(id, array[(select correta from questoes where id = (select questoes[1] from provas where id = '34000000-0000-0000-0000-000000000001'))]) from provas_alunos where prova_id = '34000000-0000-0000-0000-000000000001' \g /dev/null
reset role;
select t.ok('0340: corrigir lança no diário, convertido para o valor da avaliação', (select l.nota = 10 from notas_lancamentos l join notas_avaliacoes a on a.id = l.avaliacao_id where a.turma_id = t.i('t6') and a.nome = 'Prova' and l.aluno_id = t.i('a5')));
update provas set tipo = 'diagnostica', titulo = 'Prova' where id = '34000000-0000-0000-0000-000000000001';
delete from notas_lancamentos where aluno_id = t.i('a5');
update provas_alunos set corrigido_em = now() where prova_id = '34000000-0000-0000-0000-000000000001';
select t.ok('0340: diagnóstica não vale nota sem escolha', not exists (select 1 from notas_lancamentos where aluno_id = t.i('a5')));
update provas set diario_av = (select id from notas_avaliacoes where turma_id = t.i('t6') and nome = 'Prova') where id = '34000000-0000-0000-0000-000000000001';
update provas_alunos set corrigido_em = now() where prova_id = '34000000-0000-0000-0000-000000000001';
select t.ok('0340: diagnóstica vale nota quando o professor escolhe', (select nota = 10 from notas_lancamentos where aluno_id = t.i('a5')));
update provas set tipo = 'avaliacao', diario_av = null where id = '34000000-0000-0000-0000-000000000001';
update trimestres set trava = 'bloqueado' where ano_letivo = 2025;
set role authenticated;
select t.aceita('0340: diário fechado não impede a correção', $$select corrigir_prova(id, array[null]::int[]) from provas_alunos where prova_id = '34000000-0000-0000-0000-000000000001'$$);
select t.ok('0340: avisa que o diário está fechado', prova_diario('34000000-0000-0000-0000-000000000001', true) ->> 'motivo' like '%fechado%');
select set_config('request.jwt.claim.sub', t.i('profB')::text, false) \g /dev/null
select t.recusa('0340: professor de outra turma não lança', $$select prova_diario('34000000-0000-0000-0000-000000000001', true)$$, 'Sem acesso');
reset role;
select t.ok('0340: nota do diário fechado não muda', (select l.nota = 10 from notas_lancamentos l join notas_avaliacoes a on a.id = l.avaliacao_id where a.turma_id = t.i('t6') and a.nome = 'Prova' and l.aluno_id = t.i('a5')));
update trimestres set trava = 'liberado' where ano_letivo = 2025;
delete from notas_lancamentos where aluno_id = t.i('a5');
delete from provas where id = '34000000-0000-0000-0000-000000000001';
delete from questoes where id = '34000000-0000-0000-0000-0000000000aa';
update trimestres x set trava = y.trava from trava_antes y where x.id = y.id;
drop table trava_antes;
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.recusa('diário: professor não confere o próprio diário', $$select conferir_diario(t.i('t6'), t.i('MA'), 2025, 1)$$, 'pedagogo');

-- ===== Laudo e PEI =====
select t.ok('laudo: professor recebe o PEI, mas não o laudo', (abrir_educacao_especial(t.i('a1'), 2025))->'pei' <> 'null'::jsonb and (abrir_educacao_especial(t.i('a1'), 2025))->'laudo' = 'null'::jsonb);
select t.recusa('laudo: ninguém lê direto da tabela', $$select * from alunos_laudos$$, 'permission denied');
select t.recusa('laudo: professor não registra laudo', $$select salvar_laudo(t.i('a1'), '{"descricao":"x"}')$$, 'equipe gestora');
select t.recusa('laudo: professor não abre aluno de outra escola', $$select abrir_educacao_especial(t.i('ab'), 2025)$$, 'não tem acesso');
select t.recusa('perfil: ninguém muda o próprio papel', $$update perfis set papel = 'admin' where id = auth.uid()$$, 'permission denied');

-- ===== Professor de OUTRA escola: isolamento =====
select set_config('request.jwt.claim.sub', t.i('profB')::text, false) \g /dev/null
select t.ok('isolamento: vê só o aluno da própria turma', t.conta('alunos') = 1);
select t.ok('isolamento: não vê ' || x || ' da outra escola', t.conta(x) = 0) from unnest(array['notas_avaliacoes', 'notas_lancamentos', 'notas_paralela', 'notas_recuperacao', 'diario_aulas', 'diario_faltas', 'registros_conduta', 'busca_ativa', 'encaminhamentos', 'atestados', 'acompanhamentos', 'fichas_professores', 'estudantes', 'acessos_sensiveis', 'provas_alunos', 'conselhos_classe']) x;
select t.ok('isolamento: não vê turmas da outra escola', t.conta($$turmas where escola_id = t.i('marinalva')$$) = 0);
select t.recusa('isolamento: não lança chamada na outra escola', $$insert into diario_aulas(turma_id, componente_id, data) values (t.i('t6'), t.i('MA'), '2025-02-12')$$, 'row-level security');
select t.recusa('isolamento: não altera nota da outra escola', $$update notas_lancamentos set nota = 0$$);
select t.recusa('isolamento: não apaga aluno da outra escola', $$delete from alunos where turma_id = t.i('t6')$$);
select t.recusa('isolamento: não abre PEI da outra escola', $$select abrir_educacao_especial(t.i('a1'), 2025)$$, 'não tem acesso');
select t.recusa('isolamento: não vê indicadores da outra escola', $$select indicadores_piloto(t.i('marinalva'), 2025)$$, 'Sem acesso');
select t.recusa('isolamento: não se vincula sozinho a uma turma', $$insert into vinculos(professor_id, turma_id, componente_id) values (auth.uid(), t.i('tv'), t.i('MA'))$$, 'row-level security');
select t.ok('isolamento: painel da rede vazio para professor', (select count(*) from painel_rede(t.i('rede'), 2025)) = 0);

-- ===== Pedagogo =====
select set_config('request.jwt.claim.sub', t.i('ped')::text, false) \g /dev/null
select t.ok('pedagogo: vê os alunos da escola e nenhum de outra', t.conta('alunos') = 10 and t.conta($$alunos where turma_id = t.i('tb')$$) = 0);
select t.ok('pedagogo: abre o laudo', (abrir_educacao_especial(t.i('a1'), 2025))->'laudo' <> 'null'::jsonb);
select t.ok('acesso: registro guarda professor (PEI) e pedagogo (laudo e PEI), sem repetir', t.conta('acessos_sensiveis') = 3);
select t.recusa('acesso: ninguém apaga o registro', $$delete from acessos_sensiveis$$, 'permission denied');
select t.aceita('data simulada: aceita na turma de teste', $$update turmas set data_simulada = '2025-09-05' where id = t.i('tteste')$$);
select t.recusa('data simulada: recusada em turma comum pelo pedagogo', $$update turmas set data_simulada = '2025-09-05' where id = t.i('t6')$$, 'data_simulada_teste');
select t.aceita('data simulada: chamada aceita no dia simulado', $$insert into diario_aulas(turma_id, componente_id, data) values (t.i('tteste'), t.i('MA'), '2025-09-05')$$);
select t.recusa('data simulada: recusa depois do dia simulado', $$insert into diario_aulas(turma_id, componente_id, data) values (t.i('tteste'), t.i('MA'), '2025-09-08')$$, 'no dia ou depois');
select t.aceita('diário: pedagogo confere', $$select conferir_diario(t.i('t6'), t.i('MA'), 2025, 1)$$);
select t.ok('painel: 1 aluno com nota baixa (paralela e recuperação contam)', (select nota_baixa from painel_rede(t.i('rede'), 2025) where escola_id = t.i('marinalva')) = 1);
select t.recusa('pedagogo: não define o próprio supervisor', $$update turmas set pedagogo_id = auth.uid() where id = t.i('t6')$$, '');
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.recusa('diário conferido: professor não muda nota', $$update notas_lancamentos set nota = 1 where aluno_id = t.i('a2')$$, 'fechado');
select t.recusa('diário conferido: professor não muda paralela', $$update notas_paralela set nota = 1 where aluno_id = t.i('a2')$$, 'fechado');
select t.recusa('diário conferido: professor não lança chamada', $$insert into diario_aulas(turma_id, componente_id, data) values (t.i('t6'), t.i('MA'), '2025-02-13')$$, 'fechado');

-- ===== Direção, secretaria e coordenação =====
select set_config('request.jwt.claim.sub', t.i('dir')::text, false) \g /dev/null
select t.ok('direção: vê alunos e notas da escola', t.conta('alunos') = 10 and t.conta('notas_avaliacoes') = 3);
select t.ok('direção: não vê a outra escola', t.conta($$alunos where turma_id = t.i('tb')$$) = 0);
select set_config('request.jwt.claim.sub', t.i('sec')::text, false) \g /dev/null
select t.ok('secretaria: lê o diário da escola', t.conta('diario_aulas') > 0 and t.conta('notas_avaliacoes') = 3);
select t.recusa('secretaria: não muda nota', $$update notas_lancamentos set nota = 0$$);
select t.recusa('secretaria: não lança chamada', $$insert into diario_aulas(turma_id, componente_id, data) values (t.i('t6'), t.i('LP'), '2025-02-14')$$, 'row-level security');
select t.ok('secretaria: não recebe o laudo', (abrir_educacao_especial(t.i('a1'), 2025))->'laudo' = 'null'::jsonb);
select t.aceita('secretaria: cadastra aluno', $$insert into alunos(turma_id, numero, nome) values (t.i('t6'), 9, 'Aluno 9')$$);
select t.recusa('secretaria: não cadastra aluno em outra escola', $$insert into alunos(turma_id, numero, nome) values (t.i('tb'), 9, 'Intruso')$$, 'row-level security');
select set_config('request.jwt.claim.sub', t.i('coordM')::text, false) \g /dev/null
select t.ok('coordenação: vê só os alunos do próprio turno', t.conta($$alunos where turma_id = t.i('t6')$$) = 9 and t.conta($$alunos where turma_id = t.i('tv')$$) = 0);
select t.recusa('coordenação: não lança nota', $$insert into notas_avaliacoes(turma_id, componente_id, ano_letivo, trimestre, nome, valor) values (t.i('t6'), t.i('MA'), 2025, 2, 'x', 5)$$, 'row-level security');
select t.aceita('coordenação: registra conduta no seu turno', $$insert into registros_conduta(turma_id, aluno_id, tipo, conduta, pontos) values (t.i('t6'), t.i('a1'), 'positivo', 'participou', 1)$$);
select t.recusa('coordenação: não registra conduta em outro turno', $$insert into registros_conduta(turma_id, tipo, conduta, pontos) values (t.i('tv'), 'positivo', 'participou', 1)$$, 'row-level security');
select set_config('request.jwt.claim.sub', t.i('coordV')::text, false) \g /dev/null
select t.ok('coordenação do vespertino: não vê alunos do matutino', t.conta($$alunos where turma_id = t.i('t6')$$) = 0 and t.conta($$alunos where turma_id = t.i('tv')$$) = 1);
select set_config('request.jwt.claim.sub', t.i('semed')::text, false) \g /dev/null
select t.ok('SEMED: painel mostra as escolas da rede', (select count(*) from painel_rede(t.i('rede'), 2025)) >= 2);

-- ===== Estrutura da escola: todos consultam, só a equipe vê e-mail =====
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.ok('estrutura: professor vê a equipe, sem e-mail', count(*) > 0 and count(email) = 0) from pessoas_da_escola(t.i('marinalva'));
select t.recusa('estrutura: professor de outra escola não vê', $$select * from pessoas_da_escola(t.i('outra'))$$, 'Sem acesso');
select set_config('request.jwt.claim.sub', t.i('ped')::text, false) \g /dev/null
select t.ok('estrutura: pedagogo vê os dados completos', count(email) > 0) from pessoas_da_escola(t.i('marinalva'));
-- ===== PEI no modelo da rede (0089) =====
reset role;
update alunos_pei set dados = '{"objetivos":"objetivo fictício","mae":"Mãe fictícia"}' where aluno_id = t.i('a1');
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.ok('PEI: professor lê os objetivos, sem os dados da família', x->'pei'->'dados'->>'objetivos' <> '' and not (x->'pei'->'dados' ? 'mae')) from abrir_educacao_especial(t.i('a1'), 2025) x;
select t.recusa('PEI: professor não grava dado de saúde', $$select salvar_pei(t.i('a1'), 2025, 1, '{"medicamentos":"sim"}')$$, 'só a equipe gestora');
select t.aceita('PEI: professor grava a própria seção', $$select salvar_pei(t.i('a1'), 2025, 1, '{"barreiras":"b"}')$$);
select t.ok('PEI: gravar um campo não apaga os outros', x->'pei'->'dados'->>'objetivos' <> '' and x->'pei'->'dados'->>'barreiras' = 'b') from abrir_educacao_especial(t.i('a1'), 2025) x;
select t.recusa('PEI: professor não aprova', $$select mudar_status_pei(t.i('a1'), 2025, 1, 'aprovado')$$, 'Só o pedagogo');
select t.aceita('PEI: professor envia', $$select mudar_status_pei(t.i('a1'), 2025, 1, 'enviado')$$);
select t.recusa('PEI: enviado trava para o professor', $$select salvar_pei(t.i('a1'), 2025, 1, '{"barreiras":"c"}')$$, 'com o pedagogo');
select t.recusa('PEI: não grava direto na tabela', $$update alunos_pei set status = 'aprovado'$$, 'permission denied');
select set_config('request.jwt.claim.sub', t.i('aee')::text, false) \g /dev/null
select t.ok('PEI: cargo colaborativo existe na escola', exists (select 1 from escola_cargos where escola_id = t.i('marinalva') and codigo = 'professor_colaborativo'));
select t.ok('PEI: colaborativo sem aluno indicado não vê turma nem aluno', (select count(*) from pei_turmas(2025)) = 0 and (select count(*) from pei_alunos(t.i('t6'), 2025)) = 0);
select t.recusa('PEI: colaborativo não abre aluno que não atende', $$select abrir_educacao_especial(t.i('a1'), 2025)$$, 'não tem acesso');
select t.recusa('PEI: colaborativo não se indica', $$select definir_aee(t.i('a1'), t.i('aee'))$$, 'Só o pedagogo indica');
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.recusa('PEI: professor da turma não indica', $$select definir_aee(t.i('a1'), t.i('aee'))$$, 'Só o pedagogo indica');
select t.recusa('PEI: secretaria não indica', $$select definir_aee(t.i('a1'), t.i('aee'))$$, 'Só o pedagogo indica') from set_config('request.jwt.claim.sub', t.i('sec')::text, false);
select set_config('request.jwt.claim.sub', t.i('ped')::text, false) \g /dev/null
select t.recusa('PEI: só indica quem é colaborativo', $$select definir_aee(t.i('a1'), t.i('profA'))$$, 'não é Professor(a) Colaborativo(a)');
select t.aceita('PEI: pedagogo indica o professor colaborativo', $$select definir_aee(t.i('a1'), t.i('aee'))$$);
select set_config('request.jwt.claim.sub', t.i('aee')::text, false) \g /dev/null
select t.ok('PEI: colaborativo vê só o aluno que atende', (select count(*) from pei_turmas(2025)) = 1 and (select array_agg(id) from pei_alunos(t.i('t6'), 2025)) = array[t.i('a1')]);
select t.recusa('PEI: colaborativo não abre colega de turma do aluno', $$select abrir_educacao_especial(t.i('a2'), 2025)$$, 'não tem acesso');
select t.ok('PEI: colaborativo vê os dados da família, sem o laudo', x->'pei'->'dados'->>'mae' = 'Mãe fictícia' and x->'laudo' = 'null'::jsonb) from abrir_educacao_especial(t.i('a1'), 2025) x;
select t.aceita('PEI: colaborativo grava dado de saúde', $$select salvar_pei(t.i('a1'), 2025, 2, '{"medicamentos":"nao"}')$$);
select t.aceita('PEI: colaborativo cria o 2º semestre', $$select salvar_pei(t.i('a1'), 2025, 2, '{"objetivos":"x"}')$$);
select t.recusa('PEI: colaborativo não abre aluno de outra escola', $$select abrir_educacao_especial(t.i('ab'), 2025)$$, 'não tem acesso');
select set_config('request.jwt.claim.sub', t.i('ped')::text, false) \g /dev/null
select t.ok('PEI: pedagogo vê quantos aguardam aprovação', (select aguardando from pei_turmas(2025) where id = t.i('t6')) = 1);
select t.recusa('PEI: não devolve sem observação', $$select mudar_status_pei(t.i('a1'), 2025, 1, 'devolvido')$$, 'observação ou uma sugestão');
select t.aceita('PEI: pedagogo edita o enviado e sugere', $$select salvar_pei(t.i('a1'), 2025, 1, '{"barreiras":"b2","sug_8":"detalhar"}')$$);
select t.aceita('PEI: pedagogo devolve com sugestão', $$select mudar_status_pei(t.i('a1'), 2025, 1, 'devolvido')$$);
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.ok('PEI: professor lê a sugestão', x->'pei'->'dados'->>'sug_8' = 'detalhar') from abrir_educacao_especial(t.i('a1'), 2025) x;
select t.recusa('PEI: professor não escreve sugestão', $$select salvar_pei(t.i('a1'), 2025, 1, '{"sug_8":""}')$$, 'Só o pedagogo registra');
select t.aceita('PEI: professor reenvia', $$select mudar_status_pei(t.i('a1'), 2025, 1, 'enviado')$$);
select set_config('request.jwt.claim.sub', t.i('dir')::text, false) \g /dev/null
select t.recusa('PEI: direção consulta, mas não aprova', $$select mudar_status_pei(t.i('a1'), 2025, 1, 'aprovado')$$, 'Só o pedagogo aprova');
select set_config('request.jwt.claim.sub', t.i('ped')::text, false) \g /dev/null
select t.aceita('PEI: pedagogo aprova', $$select mudar_status_pei(t.i('a1'), 2025, 1, 'aprovado')$$);
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.recusa('PEI: aprovado trava o planejamento', $$select salvar_pei(t.i('a1'), 2025, 1, '{"barreiras":"c"}')$$, 'aprovado');
select t.aceita('PEI: aprovado aceita a avaliação do período', $$select salvar_pei(t.i('a1'), 2025, 1, '{"avaliacao_periodo":"avançou"}')$$);
select t.recusa('PEI: coordenação e professor não leem o histórico direto', $$select 1 from pei_historico$$, 'permission denied');

-- ===== Conta autônoma: turma própria =====
reset role;
insert into t.id(k) values ('auto'), ('auto2'), ('tauto'), ('aauto'), ('qauto'), ('pauto'), ('qvf'), ('qab'), ('pmista');
insert into auth.users(id, email, raw_user_meta_data, email_confirmed_at) select v, k || '@teste.local', jsonb_build_object('nome', k, 'funcao', 'individual'), now() from t.id where k in ('auto', 'auto2');
update perfis set cpf_hash = 'ficticio-' || nome, cpf_mascara = '***', cpf_status = 'ok' where id in (t.i('auto'), t.i('auto2'));
update perfis set papel = 'professor' where id in (t.i('auto'), t.i('auto2'));
insert into atuacoes(perfil_id, escola_id) values (t.i('auto'), t.i('marinalva'));
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.aceita('autônomo: cria turma própria', $$insert into turmas(id, escola_id, ano_letivo, nome, serie, turno, dono_id) values (t.i('tauto'), t.i('marinalva'), 2025, '6 A', '6º ano', 'Matutino', auth.uid())$$);
select t.aceita('autônomo: vincula a disciplina', $$insert into vinculos(professor_id, turma_id, componente_id) values (auth.uid(), t.i('tauto'), t.i('MA'))$$);
select t.aceita('autônomo: inclui aluno na própria turma', $$insert into alunos(id, turma_id, nome, numero) values (t.i('aauto'), t.i('tauto'), 'Aluno', 1)$$);
select t.aceita('autônomo: edita aluno da própria turma', $$update alunos set nome = 'Aluno B' where id = t.i('aauto')$$);
select t.recusa('autônomo: não inclui aluno em turma da rede', $$insert into alunos(turma_id, nome, numero) values (t.i('t6'), 'Intruso', 99)$$, 'row-level security');
select t.recusa('autônomo: não liga o aluno a outro cadastro', $$insert into alunos(turma_id, nome, numero, origem_id) values (t.i('tauto'), 'X', 2, t.i('a1'))$$, 'row-level security');
select t.recusa('autônomo: não move o aluno para a rede', $$update alunos set turma_id = t.i('t6') where id = t.i('aauto')$$, 'row-level security');
select t.recusa('questão: sem autorização de compartilhamento não grava', $$insert into questoes(componente_id, ano, habilidade, enunciado, alternativas, correta) values (t.i('MA'), 6, 'EF06MA02', 'x', array['1','2','3','4'], 0)$$, 'autorização de compartilhamento');
select t.aceita('autônomo: cria a própria questão', $$insert into questoes(id, componente_id, ano, habilidade, enunciado, alternativas, correta, compartilhada) values (t.i('qauto'), t.i('MA'), 6, 'EF06MA02', 'x', array['1','2','3','4'], 0, true)$$);
select t.aceita('autônomo: monta prova com a própria questão', $$insert into provas(id, componente_id, tipo, titulo, ano, questoes) values (t.i('pauto'), t.i('MA'), 'avaliacao', 'Prova', 6, array[t.i('qauto')])$$);
select t.ok('autônomo: gera a prova do aluno', vincular_prova(t.i('pauto'), array[t.i('tauto')]) = 1);
select t.ok('autônomo: prova individual criada', t.conta($$provas_alunos where aluno_id = t.i('aauto')$$) = 1);
select t.ok('código do aluno: inicial, número, inicial do último sobrenome e 2 sorteados', (select codigo ~ '^A1B-[A-HJ-NP-Z2-9]{2}$' from provas_alunos where aluno_id = t.i('aauto')));
-- Verdadeiro ou falso e abertas (0096)
insert into questoes(id, componente_id, ano, habilidade, enunciado, formato, alternativas, correta, compartilhada) values
  (t.i('qvf'), t.i('MA'), 6, 'EF06MA02', 'vf', 'vf', array['Verdadeiro','Falso'], 1, true), (t.i('qab'), t.i('MA'), 6, 'EF06MA02', 'ab', 'aberta', array['Certa','Parcial','Errada'], 0, true);
select t.recusa('questão: V ou F com alternativas trocadas não entra', $$insert into questoes(componente_id, ano, habilidade, enunciado, formato, alternativas, correta, compartilhada) values (t.i('MA'), 6, 'EF06MA02', 'x', 'vf', array['A','B'], 0, true)$$, 'questoes_formato');
insert into provas(id, componente_id, tipo, titulo, ano, questoes) values (t.i('pmista'), t.i('MA'), 'avaliacao', 'Mista', 6, array[t.i('qauto'), t.i('qvf'), t.i('qab')]);
select vincular_prova(t.i('pmista'), array[t.i('tauto')]) \g /dev/null
update provas_alunos set ordem = '{3,1,2}' where prova_id = (select id from provas where modelo_id = t.i('pmista'));
-- os testes abaixo marcam pela ordem do banco: tira o sorteio das alternativas (testado adiante)
select set_config('t.alt', (select alt_ordem::text from provas_alunos where prova_id = (select id from provas where modelo_id = t.i('pmista'))), false) \g /dev/null
update provas_alunos set alt_ordem = null where prova_id = (select id from provas where modelo_id = t.i('pmista'));
select t.ok('prova mista: aberta parcial vale meio ponto', corrigir_prova((select id from provas_alunos where prova_id = (select id from provas where modelo_id = t.i('pmista'))), array[1, 0, 1]) = 2.5);
select t.ok('prova mista: aberta sem marcação não pontua', corrigir_prova((select id from provas_alunos where prova_id = (select id from provas where modelo_id = t.i('pmista'))), array[null, 0, 0]) = 1);
update provas set online_aberta = true where modelo_id = t.i('pmista');
update provas_alunos set corrigido_em = null, respostas = null, acertos = null where prova_id = (select id from provas where modelo_id = t.i('pmista'));
select set_config('t.codigo', (select codigo from provas_alunos where prova_id = (select id from provas where modelo_id = t.i('pmista'))), false) \g /dev/null
reset role; set role anon;
select t.ok('prova online: não mostra a marcação da aberta', prova_online_abrir(current_setting('t.codigo'))->'questoes'->0->>'alternativas' = '[]');
select prova_online_enviar(current_setting('t.codigo'), array[0, 0, 1], array['meu texto', 'x', 'x']) \g /dev/null
reset role; set role authenticated;
select t.ok('prova online: aluno não pontua a própria aberta e o texto fica guardado', (select acertos = 2 and respostas[1] is null and textos[1] = 'meu texto' and textos[2] is null from provas_alunos where codigo = current_setting('t.codigo')));
-- Alternativas em ordem própria e tempo de resposta (0263)
select t.ok('alternativas: sorteia só a múltipla escolha', (select a ? t.i('qauto')::text and not (a ? t.i('qvf')::text) and not (a ? t.i('qab')::text) from (select current_setting('t.alt')::jsonb a) x));
update provas_alunos set corrigido_em = null, online_enviado_em = null, online_aberto_em = null, alt_ordem = jsonb_build_object(t.i('qauto'), '[3,2,0,1]'::jsonb) where codigo = current_setting('t.codigo');
select t.ok('alternativas: a marcação do papel vale pela ordem do aluno', corrigir_prova((select id from provas_alunos where codigo = current_setting('t.codigo')), array[null, 2, null]) = 1
  and (select respostas[2] = 0 from provas_alunos where codigo = current_setting('t.codigo')));
update provas_alunos set corrigido_em = null where codigo = current_setting('t.codigo');
reset role; set role anon;
select t.ok('prova online: alternativas na ordem do aluno, com habilidade', prova_online_abrir(current_setting('t.codigo'))->'questoes'->1->>'alternativas' = '["4","3","1","2"]'
  and prova_online_abrir(current_setting('t.codigo'))->'questoes'->1->>'habilidade' = 'EF06MA02');
reset role;
update provas_alunos set online_aberto_em = now() - interval '90 seconds' where codigo = current_setting('t.codigo');
set role anon;
select prova_online_enviar(current_setting('t.codigo'), array[null, 2, 1], null, array[null, 20, 50]) \g /dev/null
reset role; set role authenticated;
select t.ok('prova online: corrige pela ordem do aluno e guarda os tempos', (select respostas[2] = 0 and acertos = 2 and tempo_total between 89 and 95 and tempo_entre = 30.0 from provas_alunos where codigo = current_setting('t.codigo')));
reset role;
update questoes set alternativas = array['1', '2', 'A e B', 'Todas as anteriores'] where id = t.i('qauto');
select t.ok('alternativas: "todas as anteriores" mantém a ordem', sortear_alternativas(array[t.i('qauto')]) = '{}'::jsonb);
update questoes set alternativas = array['1', '2', '3', '4'] where id = t.i('qauto');
set role authenticated;
-- Valor por questão e nota (0263)
reset role;
select t.ok('nota: sem valor por questão é proporcional aos acertos', (select nota = round(p.valor * pa.acertos / 3, 2) from provas_alunos pa join provas p on p.id = pa.prova_id where pa.codigo = current_setting('t.codigo')));
update provas set valor = 10, pesos = jsonb_build_object(t.i('qauto'), 6, t.i('qvf'), 3, t.i('qab'), 1) where id = t.i('pmista') or modelo_id = t.i('pmista');
select t.ok('nota: soma o valor das questões certas', (select nota = 9.00 from provas_alunos where codigo = current_setting('t.codigo')));
set role authenticated;
-- Diário na turma própria (0095)
select t.aceita('autônomo: registra aula em sábado, fora de trimestre e sem abertura', $$insert into diario_aulas(turma_id, componente_id, data, aulas) values (t.i('tauto'), t.i('MA'), '2025-01-04', 2)$$);
select t.recusa('autônomo: não registra aula futura', $$insert into diario_aulas(turma_id, componente_id, data, aulas) values (t.i('tauto'), t.i('MA'), current_date + 5, 1)$$, 'no dia ou depois');
select t.aceita('autônomo: lança falta', $$insert into diario_faltas(aula_id, aluno_id, faltas) select id, t.i('aauto'), 2 from diario_aulas where turma_id = t.i('tauto')$$);
select t.aceita('autônomo: 1 avaliação basta', $$select salvar_avaliacoes(t.i('tauto'), t.i('MA'), 2025, 1, '[{"nome":"Prova","tipo":"Prova","data":"2025-03-10","valor":10}]')$$);
select t.recusa('autônomo: avaliação vazia não', $$select salvar_avaliacoes(t.i('tauto'), t.i('MA'), 2025, 1, '[]')$$, 'pelo menos 1');
select t.aceita('autônomo: lança nota', $$insert into notas_lancamentos(avaliacao_id, aluno_id, nota) select id, t.i('aauto'), 8 from notas_avaliacoes where turma_id = t.i('tauto')$$);
select t.recusa('autônomo: não lança aula em turma da rede', $$insert into diario_aulas(turma_id, componente_id, data, aulas) values (t.i('t6'), t.i('MA'), '2025-03-10', 1)$$);
-- Atividades e conquistas (0098) e planos (0097)
select t.aceita('conquistas: dono cria e marca o aluno', $$insert into turma_atividades(turma_id, tipo, nome, alunos) values (t.i('tauto'), 'conquista', 'Evolução', array[t.i('aauto')])$$);
select t.recusa('conquistas: não cria em turma da rede', $$insert into turma_atividades(turma_id, tipo, nome) values (t.i('t6'), 'conquista', 'X')$$, 'row-level security');
select t.ok('planos: desligados, sem limite', limite_plano('turmas') is null and limite_plano('mapa_aprendizagem') is null and meu_plano() = 'gratis');
select t.recusa('planos: professor não liga os limites', $$select ligar_limites(true)$$, 'administração');
select t.recusa('planos: professor não muda o próprio plano', $$insert into assinaturas(perfil_id, plano) values (t.i('auto'), 'premium')$$, 'permission denied');
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select ligar_limites(true) \g /dev/null
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.ok('planos: ligados, Grátis tem limite', limite_plano('turmas') = 5 and limite_plano('mapa_aprendizagem') = 0);
select t.recusa('planos: Grátis não cria conquista', $$insert into turma_atividades(turma_id, tipo, nome) values (t.i('tauto'), 'conquista', 'X')$$, 'não faz parte');
select t.ok('planos: o que já existe continua visível', t.conta($$turma_atividades where turma_id = t.i('tauto')$$) = 1);
select t.recusa('planos: 3ª prova no trimestre barrada no Grátis', $$select vincular_prova(t.i('pauto'), array[t.i('tauto')])$$, 'Limite do seu plano: 2');
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select definir_plano('auto@teste.local', 'pago') \g /dev/null
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.ok('planos: Pago', limite_plano('turmas') = 15 and limite_plano('provas_turma_trimestre') is null and limite_plano('sala_modelos') = 0);
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select ligar_limites(false) \g /dev/null
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
-- Ferramentas de aprendizagem (0140)
insert into intervencoes(turma_id, componente_id, habilidade, titulo, alunos, inicio) values (t.i('tauto'), t.i('MA'), 'EF06MA03', 'Retomada', array[t.i('aauto')], '2025-03-01');
select t.aceita('evidência: dono registra para o aluno, ligada à intervenção', $$insert into evidencias(turma_id, componente_id, habilidade, texto, alunos, nivel, data, intervencao_id) select t.i('tauto'), t.i('MA'), 'EF06MA03', 'Resolveu com estratégia própria', array[t.i('aauto')], 'parcial', '2025-03-10', id from intervencoes$$);
select t.recusa('evidência: recusa aluno de outra turma', $$insert into evidencias(turma_id, componente_id, habilidade, texto, alunos) values (t.i('tauto'), t.i('MA'), 'EF06MA03', 'texto', array[t.i('a1')])$$, 'desta turma');
select t.recusa('evidência: recusa data futura', $$insert into evidencias(turma_id, componente_id, habilidade, texto, data) values (t.i('tauto'), t.i('MA'), 'EF06MA03', 'texto', current_date + 5)$$, 'futura');
select t.recusa('evidência: não registra em turma da rede sem vínculo', $$insert into evidencias(turma_id, componente_id, habilidade, texto) values (t.i('t6'), t.i('MA'), 'EF06MA03', 'texto')$$, 'row-level security');
select t.recusa('evidência: não apaga de vez', $$delete from evidencias$$, 'permission denied');
select t.aceita('coerência: guarda a decisão', $$insert into coerencia_decisoes(turma_id, componente_id, chave, decisao) values (t.i('tauto'), t.i('MA'), 'evidencia:1', 'ignorado')$$);
reset role; alter table evidencias disable trigger regras; update evidencias set atualizado_em = now() - interval '1 day'; alter table evidencias enable trigger regras; set role authenticated;
select t.aceita('evidência: dono corrige', $$update evidencias set texto = 'Texto corrigido', autor_id = t.i('profA')$$);
select t.ok('evidência: guarda a versão anterior e o autor', (select historico->0->>'texto' = 'Resolveu com estratégia própria' and autor_id = t.i('auto') from evidencias));
select t.aceita('autônomo: arquiva a turma', $$update turmas set arquivada = true where id = t.i('tauto')$$);
select set_config('request.jwt.claim.sub', t.i('auto2')::text, false) \g /dev/null
select t.ok('autônomo: outro professor não vê alunos, mas vê a questão compartilhada', t.conta($$alunos where turma_id = t.i('tauto')$$) = 0 and t.conta($$questoes where id = t.i('qauto')$$) = 1);
select set_config('request.jwt.claim.sub', t.i('ped')::text, false) \g /dev/null
select t.ok('autônomo: pedagogo da escola não vê alunos, mas vê a questão compartilhada', t.conta($$alunos where turma_id = t.i('tauto')$$) = 0 and t.conta($$questoes where id = t.i('qauto')$$) = 1);

select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select t.ok('admin: não vê alunos nem provas de turma própria', t.conta($$alunos where turma_id = t.i('tauto')$$) = 0 and t.conta($$provas_alunos where aluno_id = t.i('aauto')$$) = 0);
select t.ok('admin: não vê as conquistas da turma própria', t.conta($$turma_atividades$$) = 0);
select t.ok('admin e pedagogo: não veem o diário da turma própria', t.conta($$diario_aulas where turma_id = t.i('tauto')$$) = 0 and t.conta($$notas_avaliacoes where turma_id = t.i('tauto')$$) = 0);
select t.ok('admin: não vê evidências, intervenções nem decisões de turma própria', t.conta('evidencias') + t.conta('intervencoes') + t.conta('coerencia_decisoes') = 0);
select set_config('request.jwt.claim.sub', x.v::text, false) from t.id x where k = 'ped' \g /dev/null
select t.ok('pedagogo: não vê evidências de turma própria', t.conta('evidencias') + t.conta('intervencoes') = 0);
select set_config('request.jwt.claim.sub', x.v::text, false) from t.id x where k = 'auto2' \g /dev/null
select t.ok('outro professor: não vê evidências de turma própria', t.conta('evidencias') + t.conta('intervencoes') = 0);
-- Na rede: o professor registra no próprio componente, o pedagogo acompanha, o colega de outro componente não vê
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.aceita('rede: professor registra evidência de grupo', $$insert into evidencias(turma_id, componente_id, habilidade, texto, alunos, data) values (t.i('t6'), t.i('MA'), 'EF06MA03', 'Grupo com dúvida', array[t.i('a8'), t.i('a2')], '2025-03-10')$$);
select set_config('request.jwt.claim.sub', t.i('profA2')::text, false) \g /dev/null
select t.ok('rede: professor de outro componente não vê', t.conta('evidencias') = 0);
select set_config('request.jwt.claim.sub', t.i('ped')::text, false) \g /dev/null
select t.ok('rede: pedagogo da turma vê', t.conta('evidencias') = 1);
-- Plano de recomposição na rede: professor envia, pedagogo aprova ou devolve
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
insert into intervencoes(turma_id, componente_id, habilidade, titulo, envio) values (t.i('t6'), t.i('MA'), 'EF06MA03', 'Recomposição da rede', 'aprovado');
select t.ok('recomposição: nasce sem envio', (select envio = 'nao' from intervencoes where turma_id = t.i('t6')));
select t.aceita('recomposição: professor envia', $$update intervencoes set envio = 'enviado' where turma_id = t.i('t6')$$);
select t.recusa('recomposição: professor não aprova o próprio plano', $$update intervencoes set envio = 'aprovado' where turma_id = t.i('t6')$$, 'pedagogo');
select set_config('request.jwt.claim.sub', t.i('ped')::text, false) \g /dev/null
select t.recusa('recomposição: devolver exige observação', $$update intervencoes set envio = 'devolvido' where turma_id = t.i('t6')$$, 'observação');
select t.aceita('recomposição: pedagogo devolve com observação', $$update intervencoes set envio = 'devolvido', obs_pedagogo = 'Detalhar a atividade' where turma_id = t.i('t6')$$);
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.aceita('recomposição: professor ajusta e reenvia', $$update intervencoes set atividade = 'Jogo em duplas', envio = 'enviado' where turma_id = t.i('t6')$$);
select set_config('request.jwt.claim.sub', t.i('ped')::text, false) \g /dev/null
select t.aceita('recomposição: pedagogo aprova', $$update intervencoes set envio = 'aprovado' where turma_id = t.i('t6')$$);
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
update intervencoes set objetivo = 'Novo objetivo' where turma_id = t.i('t6');
select t.ok('recomposição: mudar o texto pede novo envio', (select envio = 'nao' from intervencoes where turma_id = t.i('t6')));
-- Aluno excluído: some o que é só dele, sai do grupo e nunca vira "turma toda"
reset role; begin;
alter table alunos disable trigger aluno_nunca_apagado; -- só para testar a limpeza; desfeito no rollback
delete from alunos where id in (t.i('aauto'), t.i('a8'));
insert into t.resultado(nome, ok) select 'aluno excluído: apaga evidência e intervenção só dele', not exists (select 1 from evidencias where turma_id = t.i('tauto')) and not exists (select 1 from intervencoes where turma_id = t.i('tauto'));
insert into t.resultado(nome, ok) select 'aluno excluído: sai do grupo', (select alunos = array[t.i('a2')] from evidencias where turma_id = t.i('t6'));
select string_agg(ok::text, '') = 'truetrue' as passou from (select ok from t.resultado order by n desc limit 2) x \gset
rollback;
select t.ok('aluno excluído: registros só dele somem e ele sai do grupo', :'passou'::boolean);
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select t.recusa('admin: não altera aluno de turma própria', $$update alunos set nome = 'X' where id = t.i('aauto')$$);
select t.recusa('admin: não inclui aluno em turma própria', $$insert into alunos(turma_id, nome) values (t.i('tauto'), 'X')$$, 'row-level security');
select t.ok('admin: continua vendo os alunos da rede', t.conta($$alunos where turma_id = t.i('t6')$$) > 0);
select t.aceita('admin: continua editando aluno da rede', $$update alunos set nome = nome where id = t.i('a1')$$);

-- ===== Autorização automática do autônomo (0095) =====
reset role;
insert into t.id(k) values ('novo1'), ('novo2'), ('novo3');
insert into auth.users(id, email, raw_user_meta_data, email_confirmed_at) select v, k || '@teste.local', jsonb_build_object('nome', k, 'funcao', case k when 'novo3' then 'convite' else 'individual' end), case k when 'novo2' then null else now() end from t.id where k in ('novo1', 'novo2', 'novo3');
update perfis set lgpd_aceite_em = now() where id in (t.i('novo1'), t.i('novo2'), t.i('novo3'));
select t.ok('autorização: só com o termo, continua aguardando', (select papel from perfis where id = t.i('novo1')) = 'pendente');
update perfis set cpf_hash = 'ficticio-' || nome, cpf_mascara = '***', cpf_status = 'ok', nascimento = '1990-01-01' where id in (t.i('novo1'), t.i('novo2'), t.i('novo3'));
select t.ok('autorização: com CPF, nascimento, termo e e-mail, libera sozinha', (select papel = 'professor' and modo_trabalho = 'autonomo' and escola_id is null from perfis where id = t.i('novo1')));
select t.ok('autorização: sem e-mail confirmado não libera', (select papel from perfis where id = t.i('novo2')) = 'pendente');
select t.ok('autorização: conta da rede não libera sozinha', (select papel from perfis where id = t.i('novo3')) = 'pendente');
update perfis set papel = 'pendente' where id = t.i('novo1');
update perfis set nome = 'outro', cpf_hash = 'ficticio-x' where id = t.i('novo1');
select t.ok('autorização: bloqueada pelo administrador, não se libera', (select papel from perfis where id = t.i('novo1')) = 'pendente');
set role authenticated;

-- ===== DUCAI Sala (0120 e 0121) =====
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.aceita('Sala: cria a própria atividade', $$insert into sala_atividades(titulo, palavras) values ('Minha', '[{"palavra":"Sol","dicas":["Estrela"]}]')$$);
select t.recusa('Sala: não cria modelo', $$insert into sala_atividades(titulo, modelo) values ('Falso modelo', true)$$, 'row-level security');
select t.recusa('Sala: não cria em nome de outro', $$insert into sala_atividades(titulo, autor_id) values ('X', t.i('auto2'))$$, 'row-level security');
select t.ok('Sala: vê os 14 modelos prontos, com disciplina', t.conta('sala_atividades where modelo and componente_id is not null') = 14);
select t.recusa('Sala: não altera modelo', $$update sala_atividades set titulo = 'X' where modelo$$);
select t.recusa('Sala: não apaga modelo', $$delete from sala_atividades where modelo$$);
select t.aceita('Sala: placar sem turma', $$insert into sala_placares(equipes) values ('[]') on conflict (autor_id, turma_id) do update set equipes = excluded.equipes$$);
select t.aceita('Sala: placar sem turma é um só', $$insert into sala_placares(equipes) values ('[{"nome":"A"}]') on conflict (autor_id, turma_id) do update set equipes = excluded.equipes$$);
select t.ok('Sala: um placar gravado', t.conta('sala_placares') = 1);
select t.ok('Sala: atividade fica se a conta do autor for excluída', (select confdeltype = 'n' from pg_constraint where conname = 'sala_atividades_autor_id_fkey'));
select t.aceita('Sala: placar da própria turma', $$insert into sala_placares(turma_id) values (t.i('tauto'))$$);
select t.recusa('Sala: placar de turma alheia não', $$insert into sala_placares(turma_id) values (t.i('tb'))$$, 'row-level security');
select set_config('request.jwt.claim.sub', x::text, false), t.ok('Sala: outra conta não vê atividade nem placar', t.conta('sala_atividades where not modelo') = 0 and t.conta('sala_placares') = 0) from unnest(array[t.i('auto2')]) x \g /dev/null
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select t.ok('Sala: administrador não vê atividade nem placar', t.conta('sala_atividades where not modelo') = 0 and t.conta('sala_placares') = 0);
-- Limites por plano (0122); a conta está no Pago desde o teste dos planos
select definir_plano('auto@teste.local', 'gratis') \g /dev/null
reset role; update planos_config set ativo = true; set role authenticated;
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.ok('Sala, Grátis: a atividade salva continua e os modelos somem', t.conta('sala_atividades where not modelo') = 1 and t.conta('sala_atividades where modelo') = 0);
select t.recusa('Sala, Grátis: segunda atividade é barrada', $$insert into sala_atividades(titulo) values ('Segunda')$$, 'Limite do seu plano: 1');
select t.aceita('Sala, Grátis: continua editando a que já tem', $$update sala_atividades set titulo = 'Minha 2' where not modelo$$);
reset role; update planos_config set ativo = false; set role authenticated;
select t.aceita('Sala, limites desligados: cria outra', $$insert into sala_atividades(titulo) values ('Segunda')$$);
select t.ok('Sala, limites desligados: vê os modelos', t.conta('sala_atividades where modelo') = 14);

-- ===== Documentos (0160) e Jornada (0161) =====
reset role;
update perfis set papel = 'professor' where id in (t.i('auto'), t.i('auto2')) and papel = 'pendente';
insert into t.id values ('doc', gen_random_uuid()), ('s1', gen_random_uuid()), ('s2', gen_random_uuid()), ('s3', gen_random_uuid());
insert into documentos(id, dono_id, titulo) values (t.i('doc'), t.i('auto'), 'Relato');
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.aceita('documentos: cria pasta', $$insert into documento_pastas(nome) values ('Relatórios')$$);
select t.recusa('documentos: pasta repetida não', $$insert into documento_pastas(nome) values ('relatórios')$$, 'duplicate');
select t.aceita('documentos: cria documento na pasta', $$insert into documentos(titulo, pasta_id) select 'Plano', id from documento_pastas$$);
select t.recusa('documentos: o texto não muda por fora da função', $$update documentos set conteudo = '{}'$$, 'permission denied');
select t.ok('documentos: dono abre e pode editar', (abrir_documento(t.i('doc'), t.i('s1'))->'edicao'->>'ok')::boolean);
select t.ok('documentos: salva', salvar_documento(t.i('doc'), t.i('s1'), 1, 'Relato', '{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"primeira versão do texto"}]}]}') = 2);
select t.aceita('documentos: envia o arquivo na própria pasta', $$insert into storage.objects(bucket_id, name, metadata) values ('documentos', t.i('auto')::text || '/' || t.i('doc')::text, '{"size":1000}')$$);
select t.recusa('documentos: não envia na pasta de outra pessoa', $$insert into storage.objects(bucket_id, name) values ('documentos', t.i('auto2')::text || '/' || t.i('doc')::text)$$, 'row-level security');
select t.aceita('documentos: guarda imagem', $$insert into documento_imagens(documento_id, arquivo) values (t.i('doc'), t.i('auto')::text || '/' || t.i('doc')::text)$$);
select t.recusa('documentos: recusa imagem de endereço externo', $$insert into documento_imagens(documento_id, arquivo) values (t.i('doc'), 'https://exemplo.com/a.png')$$);
select t.ok('documentos: a imagem conta no espaço', (select sum(tamanho) = 1000 from documento_imagens));
select t.recusa('documentos: não apaga sem passar pela lixeira', $$delete from documentos where id = t.i('doc')$$);
select set_config('request.jwt.claim.sub', x::text, false), t.ok('documentos: outra conta e administrador não veem', t.conta('documentos') = 0 and t.conta('documento_imagens') = 0 and t.conta('documento_pastas') = 0 and abrir_documento(t.i('doc'), t.i('s2')) is null) from unnest(array[t.i('auto2'), t.i('admin')]) x \g /dev/null
select set_config('request.jwt.claim.sub', t.i('auto2')::text, false) \g /dev/null
select t.recusa('documentos: outra conta não se dá acesso', $$insert into documento_acessos(documento_id, email, papel) values (t.i('doc'), 'terceira@teste.local', 'editar')$$, 'row-level security');
select t.recusa('documentos: outra conta não copia', $$select copiar_documento(t.i('doc'))$$, 'não encontrado');
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.aceita('compartilhar: por e-mail, com maiúsculas e espaço', $$insert into documento_acessos(documento_id, email, papel) select t.i('doc'), ' ' || upper(email) || ' ', 'ler' from (select t.email_de('auto2') as email) x$$);
select t.aceita('compartilhar: aceita quem ainda não tem conta', $$insert into documento_acessos(documento_id, email) values (t.i('doc'), 'futura@teste.local')$$);
select t.recusa('compartilhar: e-mail inválido não', $$insert into documento_acessos(documento_id, email) values (t.i('doc'), 'abc')$$, 'Confira');
select set_config('request.jwt.claim.sub', t.i('auto2')::text, false) \g /dev/null
select t.ok('compartilhar: aparece como novo para quem recebeu', (select count(*) = 1 and bool_and(novo and papel = 'ler') from meus_documentos()));
select t.ok('compartilhar: quem só lê não edita', (abrir_documento(t.i('doc'), t.i('s2'))->'edicao'->>'motivo') = 'papel');
select t.ok('compartilhar: quem recebeu vê o arquivo da imagem', (select count(*) = 1 from storage.objects where bucket_id = 'documentos'));
with x as (delete from storage.objects where bucket_id = 'documentos' returning 1) select t.ok('compartilhar: quem recebeu não apaga o arquivo', (select count(*) = 0 from x));
select t.ok('compartilhar: depois de aberto, deixa de ser novo', (select not bool_or(novo) from meus_documentos()));
select t.recusa('compartilhar: quem só lê não salva', $$select salvar_documento(t.i('doc'), t.i('s2'), 2, 'x', '{}')$$, 'não pode mais editar');
select t.recusa('compartilhar: quem só lê não comenta', $$insert into documento_comentarios(documento_id, texto) values (t.i('doc'), 'oi')$$, 'row-level security');
select t.recusa('compartilhar: quem só lê não aumenta o próprio acesso', $$update documento_acessos set papel = 'editar'$$);
select t.ok('compartilhar: não vê os outros convidados nem as versões', t.conta('documento_acessos') = 1 and t.conta('documento_versoes') = 0);
select t.ok('compartilhar: não abre turma nem aluno do dono', t.conta('turmas where dono_id = t.i(''auto'')') = 0 and t.conta('alunos where turma_id = t.i(''tauto'')') = 0);
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
update documento_acessos set papel = 'editar' where email = t.email_de('auto2');
select set_config('request.jwt.claim.sub', t.i('auto2')::text, false) \g /dev/null
select t.ok('edição: uma pessoa por vez', (abrir_documento(t.i('doc'), t.i('s2'))->'edicao'->>'motivo') = 'ocupado');
select t.recusa('edição: não grava por cima de quem está editando', $$select salvar_documento(t.i('doc'), t.i('s2'), 2, 'x', '{}')$$, 'CONFLITO');
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.ok('edição: a mesma pessoa continua em outra janela', (abrir_documento(t.i('doc'), t.i('s3'))->'edicao'->>'ok')::boolean);
select t.recusa('edição: a janela antiga não grava por cima', $$select salvar_documento(t.i('doc'), t.i('s1'), 2, 'x', '{}')$$, 'CONFLITO');
select soltar_documento(t.i('doc'), t.i('s3')) \g /dev/null
select set_config('request.jwt.claim.sub', t.i('auto2')::text, false) \g /dev/null
select t.ok('edição: convidado edita quando a vaga é liberada', (editar_documento(t.i('doc'), t.i('s2'))->>'ok')::boolean);
select t.ok('edição: convidado salva', salvar_documento(t.i('doc'), t.i('s2'), 2, 'Relato', '{"type":"doc","content":[]}') = 3);
select t.ok('versões: o texto anterior ficou guardado', (select count(*) = 1 and bool_and(conteudo::text like '%primeira versão%') from documento_versoes));
select t.recusa('compartilhar: convidado não move, não renomeia e não exclui', $$update documentos set excluido_em = now() where id = t.i('doc')$$);
select t.aceita('comentários: convidado comenta', $$insert into documento_comentarios(documento_id, texto) values (t.i('doc'), 'Ficou ótimo')$$);
select t.ok('cópia: convidado leva uma cópia sua', copiar_documento(t.i('doc'), jsonb_build_object('type', 'doc', 'img', (select id from documento_imagens where documento_id = t.i('doc') limit 1))) is not null and t.conta('documentos where dono_id = auth.uid()') = 1);
select t.ok('cópia: a imagem vai junto, com o mesmo arquivo', (select count(*) = 2 and count(distinct arquivo) = 1 from documento_imagens));
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.aceita('lixeira: dono exclui', $$update documentos set excluido_em = now() where id = t.i('doc')$$);
select set_config('request.jwt.claim.sub', t.i('auto2')::text, false) \g /dev/null
select t.ok('lixeira: some para o convidado', abrir_documento(t.i('doc'), t.i('s2')) is null and t.conta('documento_comentarios') = 0);
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.aceita('pasta: excluir', 'delete from documento_pastas');
select t.ok('pasta: excluída, o documento fica', t.conta($$documentos where titulo = 'Plano' and pasta_id is null$$) = 1);
select t.aceita('lixeira: apaga de vez', $$delete from documentos where id = t.i('doc')$$);
select t.ok('jornada: reúne só as turmas do dono', (minha_jornada((select ano_letivo from turmas where id = t.i('tauto')))->>'turmas')::int = t.conta($$turmas where dono_id = auth.uid() and not arquivada and ano_letivo = (select ano_letivo from turmas where id = t.i('tauto'))$$));
select t.aceita('pulso: responde', 'insert into pulso_respostas(pergunta_id, opcao) values (1, 2)');
select t.recusa('pulso: opção que não existe', 'insert into pulso_respostas(pergunta_id, opcao) values (2, 9)', 'opções');
select t.ok('pulso: com menos de 10 respostas, não mostra resultado', (select respondi and total is null and votos is null from pulso_resultados() where id = 1));
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select t.ok('pulso: administrador não lê a resposta de ninguém', t.conta('pulso_respostas') = 0);
-- Com os limites ligados: a conta grátis não cria, mas abre o que recebeu
reset role; update planos_config set ativo = true; set role authenticated;
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.recusa('plano grátis: não cria documento', $$insert into documentos(titulo) values ('x')$$, 'não faz parte');
select t.ok('plano grátis: continua lendo o que já criou', t.conta('documentos') = 1 and (select abrir_documento(id, t.i('s1'))->'edicao'->>'motivo' = 'plano' from documentos));
reset role; update planos_config set ativo = false; set role authenticated;

-- ===== Rede estadual do ES (0100) =====
reset role;
select t.ok('rede estadual: 11 Superintendências e 78 municípios, sem repetir', (select count(*) = 11 and sum(cardinality(municipios)) = 78 from superintendencias) and (select count(distinct m) = 78 from superintendencias, unnest(municipios) m));
select t.ok('rede estadual: brasão cadastrado e nenhuma escola ativada', (select logo is not null from redes where tipo = 'estadual' and uf = 'ES') and not exists (select 1 from escolas e join redes r on r.id = e.rede_id where r.tipo = 'estadual' and e.modo = 'institucional'));
select t.ok('componentes: a rede municipal continua com 8', (select count(*) from componentes where fundamental) = 8 and (select count(*) from componentes) > 8);
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('autonomo')::text, false) \g /dev/null
select t.ok('superintendências: usuário logado lê', t.conta('superintendencias') = 11);
select t.recusa('superintendências: professor não altera', $$insert into superintendencias(rede_id, nome, municipios) select rede_id, 'X', '{}' from superintendencias limit 1$$, 'row-level security');
reset role; set role anon;
select t.recusa('superintendências: visitante não lê', 'select 1 from superintendencias limit 1', 'permission denied');
reset role; set role authenticated;

-- Ideb por escola (0099): dado público, só leitura para quem entrou
select t.ok('ideb: usuário logado lê', t.conta('ideb_escolas') = 0);
select t.recusa('ideb: ninguém altera pela plataforma', $$insert into ideb_escolas(inep) values ('1')$$, 'permission denied');
reset role; set role anon;
select t.recusa('ideb: visitante não lê', 'select 1 from ideb_escolas limit 1', 'permission denied');
reset role; set role authenticated;

-- ===== Entrar com o Google (0220) e Google Agenda (0221) =====
reset role;
insert into auth.users(id, email, raw_user_meta_data, raw_app_meta_data, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000f1', 'google1@teste.local', '{"full_name": "Prof Google", "email_verified": true}', '{"provider": "google"}', now()),
  ('00000000-0000-0000-0000-0000000000f2', 'convite1@teste.local', '{"nome": "Convidada", "funcao": "Professor(a)"}', '{"provider": "email"}', now());
select t.ok('google: conta nova vira Conta Pessoal, com nome, aguardando CPF e termo', (select nome = 'Prof Google' and modo_trabalho = 'autonomo' and papel = 'pendente' and funcao_solicitada = 'professor' and escola_id is null from perfis where email = 'google1@teste.local'));
select t.ok('google: convite da escola continua no modo rede', (select modo_trabalho = 'rede' and funcao_solicitada is null from perfis where email = 'convite1@teste.local'));
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
insert into compromissos(titulo, descricao, inicio, fim, situacao) values ('Agenda visível', 'descrição secreta', now(), now() + interval '1 hour', 'pendente'), ('Agenda cancelada', null, now(), now() + interval '1 hour', 'cancelado');
select ligar_agenda() as cod \gset
select t.ok('agenda: dono lê o próprio endereço', t.conta('agenda_links') = 1);
select t.recusa('agenda: ninguém grava o endereço direto', $$update agenda_links set codigo = 'x'$$, 'permission denied');
select set_config('request.jwt.claim.sub', t.i('auto2')::text, false) \g /dev/null
select t.ok('agenda: outra conta não vê o endereço', t.conta('agenda_links') = 0);
reset role; set role anon;
select set_config('request.jwt.claim.sub', '', false) \g /dev/null
select agenda_publica(:'cod')::text as ag \gset
select agenda_publica('errado') is null as errado \gset
select t.recusa('agenda: visitante não lista endereços', 'select 1 from agenda_links limit 1', 'permission denied');
select t.recusa('agenda: visitante não liga', 'select ligar_agenda()', 'permission denied');
reset role;
select t.ok('agenda: traz o compromisso, sem descrição e sem cancelados', :'ag' like '%Agenda visível%' and :'ag' not like '%secreta%' and :'ag' not like '%cancelada%');
select t.ok('agenda: código errado não traz nada', :'errado'::boolean);
update planos_config set ativo = true;
select t.ok('agenda: fora do plano, o endereço para', agenda_publica(:'cod') is null);
insert into assinaturas(perfil_id, plano) values (t.i('auto'), 'pago') on conflict (perfil_id) do update set plano = 'pago', ate = null;
select t.ok('agenda: no plano Pago, funciona', agenda_publica(:'cod') is not null);
delete from assinaturas where perfil_id = t.i('auto');
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.recusa('agenda: plano grátis não liga', 'select ligar_agenda()', 'não faz parte');
reset role; update planos_config set ativo = false; set role authenticated;
select ligar_agenda() as novo \gset
reset role;
select t.ok('agenda: trocar o endereço derruba o anterior', agenda_publica(:'cod') is null and agenda_publica(:'novo') is not null);
set role authenticated; select desligar_agenda(); reset role;
select t.ok('agenda: desligar derruba o endereço', agenda_publica(:'novo') is null);
set role authenticated;

-- ===== Conta sem escola e visitante =====
select set_config('request.jwt.claim.sub', t.i('solto')::text, false) \g /dev/null
select t.ok('conta sem escola: não vê ' || x, t.conta(x) = 0) from unnest(array['alunos', 'notas_lancamentos', 'diario_faltas', 'registros_conduta', 'vinculos', 'lotacoes']) x;
select t.recusa('uso do banco: só o admin vê', $$select uso_banco()$$, 'administração');
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select t.ok('uso do banco: admin vê', (uso_banco()->>'bytes')::bigint > 0);
select t.ok('avisos: admin recebe todas as partes', (inicio_avisos(true, true, true, t.i('marinalva'), 2025, 'x@x')) ?& array['cadastros','paraAprovar','meusPlanos','ocorrencias','alertas','inconsistencias','buscaAtiva','paralelas','encaminhamentos','docsNovos']);
select t.ok('indicadores: contam só turmas reais', (indicadores_piloto(t.i('marinalva'), 2025)->>'chamadas')::int = 2);
-- ===== Isolamento: Atividades e Jornada na rede (0266), Aprendizagem, Sala e Documentos =====
reset role;
insert into evidencias(turma_id, componente_id, habilidade, data, texto, autor_id) values (t.i('t6'), t.i('MA'), 'ISO-MA', '2025-03-10', 'do profA', t.i('profA'));
insert into intervencoes(turma_id, componente_id, habilidade, titulo, autor_id) values (t.i('t6'), t.i('MA'), 'ISO-MA', 'Retomada isolamento', t.i('profA'));
insert into sala_atividades(autor_id, titulo) values (t.i('profA'), 'Sala isolamento');
insert into documentos(dono_id, titulo) values (t.i('profA'), 'Documento isolamento');
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.aceita('rede: professor cria atividade na turma do vínculo', $$insert into turma_atividades(turma_id, tipo, nome) values (t.i('t6'), 'atividade', 'Atividade isolamento')$$);
select t.recusa('rede: professor não cria atividade em turma de outra escola', $$insert into turma_atividades(turma_id, tipo, nome) values (t.i('tb'), 'atividade', 'x')$$, 'row-level security');
select t.ok('rede: jornada traz as turmas e a evidência do professor', (j->>'turmas')::int >= 1 and j->'evidencias' @> '[{"habilidade":"ISO-MA"}]') from (select minha_jornada(2025, t.i('marinalva'), true) j) q;
select t.ok('conta pessoal: jornada não traz turmas da rede', (minha_jornada(2025, null, false)->>'turmas')::int = 0);
select set_config('request.jwt.claim.sub', t.i('profA2')::text, false) \g /dev/null
select t.ok('isolamento: outro professor da mesma turma não vê a atividade', t.conta($$turma_atividades where nome = 'Atividade isolamento'$$) = 0);
select t.ok('isolamento: jornada do outro componente não traz a evidência', not (minha_jornada(2025, t.i('marinalva'), true)->'evidencias' @> '[{"habilidade":"ISO-MA"}]'));
reset role;
insert into redes(nome, municipio, tipo) values ('Rede fictícia B', 'Outra Cidade', 'municipal');
update escolas set rede_id = (select id from redes where nome = 'Rede fictícia B') where id = t.i('outra');
set role authenticated;
do $$ declare q text; quem text; begin
  foreach quem in array array['profB', 'auto'] loop
    perform set_config('request.jwt.claim.sub', t.i(quem)::text, false);
    foreach q in array array[$q$turma_atividades where nome = 'Atividade isolamento'$q$, $q$evidencias where habilidade = 'ISO-MA'$q$, $q$intervencoes where habilidade = 'ISO-MA'$q$,
      $q$sala_atividades where titulo = 'Sala isolamento'$q$, $q$documentos where titulo = 'Documento isolamento'$q$, $q$alunos where turma_id = t.i('t6')$q$, $q$diario_aulas where turma_id = t.i('t6')$q$, $q$turma_atividades where turma_id = t.i('t6')$q$] loop
      perform t.ok('isolamento: ' || case quem when 'auto' then 'Conta Pessoal' else 'outra rede/escola' end || ' não vê ' || q, t.conta(q) = 0);
    end loop;
    perform t.ok('isolamento: jornada de ' || quem || ' não traz dados do profA', not (coalesce(minha_jornada(2025, null, quem = 'profB')->'evidencias', '[]') @> '[{"habilidade":"ISO-MA"}]'));
    perform t.ok('isolamento: ' || quem || ' não entra pela escola alheia', (minha_jornada(2025, t.i('marinalva'), true)->>'turmas')::int = 0);
  end loop;
end $$;
-- ===== Aviso de compartilhamento (0267): só o servidor, com limite =====
reset role;
insert into documentos(dono_id, titulo) values (t.i('profA'), 'Documento aviso');
select t.ok('aviso: o primeiro passa', registrar_aviso_documento(t.i('profA'), (select id from documentos where titulo = 'Documento aviso'), 'x@teste.local'));
select t.ok('aviso: repetido em 1 hora não passa', not registrar_aviso_documento(t.i('profA'), (select id from documentos where titulo = 'Documento aviso'), 'x@teste.local'));
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.recusa('aviso: usuário não lê o controle', 'select 1 from documento_avisos', 'permission denied');
select t.recusa('aviso: usuário não chama o registro', $$select registrar_aviso_documento(t.i('profA'), gen_random_uuid(), 'x@teste.local')$$, 'permission denied');
reset role; set role anon;
select set_config('request.jwt.claim.sub', '', false) \g /dev/null
select t.recusa('visitante: não lê ' || x, 'select 1 from ' || x || ' limit 1', 'permission denied') from unnest(array['alunos', 'estudantes', 'perfis', 'notas_lancamentos', 'diario_faltas', 'alunos_laudos', 'alunos_pei', 'registros_conduta', 'acessos_sensiveis', 'pei_historico', 'alunos_aee', 'evidencias', 'intervencoes', 'coerencia_decisoes', 'sala_atividades', 'sala_placares', 'documentos', 'documento_acessos', 'documento_imagens', 'pulso_respostas']) x;
select t.recusa('visitante: não executa ' || x, 'select ' || x, 'permission denied') from unnest(array['uso_banco()', $$salvar_laudo(t.i('a1'), '{}')$$, $$abrir_educacao_especial(t.i('a1'), 2025)$$, $$salvar_pei(t.i('a1'), 2025, 1, '{}')$$, $$pei_turmas(2025)$$, $$definir_aee(t.i('a1'), null)$$, $$indicadores_piloto(t.i('marinalva'), 2025)$$, 'meus_documentos()', 'minha_jornada(2025)', $$inicio_avisos(false, false, false, null, 2025, 'x@x')$$]) x;
reset role;

-- ===== 0283: pedagogo só gerencia as turmas que supervisiona; lembretes =====
reset role;
update turmas set pedagogo_id = t.i('ped') where id = t.i('t6');
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('ped')::text, false) \g /dev/null
select t.aceita('0283: pedagogo inclui aluno na turma que supervisiona', $$insert into alunos(turma_id, numero, nome) values (t.i('t6'), 20, 'Novo')$$);
select t.recusa('0283: pedagogo não inclui aluno em turma sem supervisão', $$insert into alunos(turma_id, numero, nome) values (t.i('tv'), 20, 'Novo')$$, 'row-level');
select t.recusa('0283: pedagogo não exclui aluno de turma sem supervisão', $$delete from alunos where turma_id = t.i('tv')$$);
select t.recusa('0283: pedagogo não vincula professor em turma sem supervisão', $$insert into vinculos(professor_id, turma_id, componente_id) values (t.i('profA'), t.i('tv'), t.i('MA'))$$, 'row-level');
select t.aceita('0283: pedagogo envia lembrete', $$insert into lembretes(professor_id, turma_id, componente_id, texto) values (t.i('profA'), t.i('t6'), t.i('MA'), 'Falta a chamada')$$);
select set_config('request.jwt.claim.sub', t.i('sec')::text, false) \g /dev/null
select t.aceita('0283: secretaria vincula professor', $$insert into vinculos(professor_id, turma_id, componente_id) values (t.i('profA'), t.i('tv'), t.i('MA'))$$);
select t.recusa('0283: secretaria não envia lembrete', $$insert into lembretes(professor_id, turma_id, componente_id, texto) values (t.i('profA'), t.i('tv'), t.i('MA'), 'x')$$, 'row-level');
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.aceita('0283: professor marca o lembrete como visto', $$update lembretes set visto_em = now()$$);
select t.recusa('0283: professor não altera o texto', $$update lembretes set texto = 'y'$$, 'permission denied');
select set_config('request.jwt.claim.sub', t.i('ped')::text, false) \g /dev/null
select t.recusa('0283: pedagogo não cria turma', $$insert into turmas(escola_id, ano_letivo, nome) values (t.i('marinalva'), 2025, '6º Z')$$, 'row-level');
select t.recusa('0283: pedagogo não apaga turma', $$delete from turmas where id = t.i('tv')$$);
select set_config('request.jwt.claim.sub', t.i('sec')::text, false) \g /dev/null
select t.aceita('0283: secretaria cria turma', $$insert into turmas(escola_id, ano_letivo, nome) values (t.i('marinalva'), 2025, '6º Z')$$);
-- ===== Três planos (0320) =====
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.recusa('planos 0320: professor não muda a tabela', $$select salvar_limite('turmas', 99, 99, 99, true)$$, 'administração');
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select ligar_limites(true) \g /dev/null
select salvar_limite('evidencias', 0, 0, null, false) \g /dev/null
select t.recusa('planos 0320: sim/não não aceita quantidade', $$select salvar_limite('evidencias', 3, 0, null, true)$$, 'inválido');
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.ok('planos 0320: rede sem quantidade e só o desmarcado sai', em_rede() and limite_plano('turmas') is null and limite_plano('sala_atividades') is null and limite_plano('documentos') is null and limite_plano('evidencias') = 0);
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.recusa('planos 0320: sem o recurso não registra evidência', $$insert into evidencias(turma_id, componente_id, habilidade, texto, data) values (t.i('tauto'), t.i('MA'), 'EF06MA03', 'X', '2025-03-10')$$, 'não faz parte');
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select salvar_limite('evidencias', 0, 0, null, true) \g /dev/null
select ligar_limites(false) \g /dev/null
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null

reset role;

insert into fichas_professores(escola_id, nome, email) values (t.i('marinalva'), 'Ficha Teste', 'ficha-teste@exemplo.com');
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('ped')::text, false) \g /dev/null
select t.recusa('0301: pedagogo não troca a escola da ficha', $$update fichas_professores set escola_id = t.i('outra') where email = 'ficha-teste@exemplo.com'$$, 'secretaria');
select t.aceita('0301: pedagogo edita a ficha', $$update fichas_professores set telefone = '1' where email = 'ficha-teste@exemplo.com'$$);
reset role;

select t.ok('0301: avisos e painel contam só a rede e seguem sem as turmas de teste',
  (select bool_and(prosrc like '%t.dono_id is null%' and prosrc like '%not ilike ''%teste%''%') from pg_proc where proname in ('inconsistencias', 'painel_rede')));

select set_config('request.jwt.claim.sub', '', false) \g /dev/null
update turmas set pedagogo_id = t.i('ped') where id = t.i('t6');
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.ok('0302: professor da turma vê o nome do supervisor', t.conta('nomes_equipe_turma(t.i(''t6''))') = 1);
select set_config('request.jwt.claim.sub', t.i('profB')::text, false) \g /dev/null
select t.ok('0302: professor de outra escola não vê', t.conta('nomes_equipe_turma(t.i(''t6''))') = 0);
-- ===== Pagamentos (0321) =====
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.recusa('pagamentos: venda fechada', $$select novo_pedido('pago', 'mes', 'pix')$$, 'ainda não estão');
select t.recusa('pagamentos: professor não libera plano', $$select liberar_plano(gen_random_uuid(), 'x')$$, 'permission denied');
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select t.ok('pagamentos: administração testa com o preço do servidor', (novo_pedido('premium', 'ano', 'pix')).valor = 320.76);
reset role;
select liberar_plano((select id from pagamentos limit 1), 'k1') \g /dev/null
select liberar_plano((select id from pagamentos limit 1), 'k1') \g /dev/null
select t.ok('pagamentos: libera um período e a mesma cobrança não soma', (select a.ate = ((now() at time zone 'America/Sao_Paulo')::date + interval '1 year')::date from assinaturas a join pagamentos p using (perfil_id) limit 1) and (select count(*) = 1 from pagamentos_confirmados));
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.ok('pagamentos: um não vê o do outro', t.conta('pagamentos') = 0);

-- ===== Migrar Plano (0324) =====
reset role;
update assinaturas set plano = 'pago', ate = (now() at time zone 'America/Sao_Paulo')::date + 40, definida_por = null where perfil_id = t.i('admin');
select liberar_plano((select id from pagamentos where plano = 'premium' limit 1), 'm1') \g /dev/null
select t.ok('0324: dias do Básico viram dias do Premium na proporção', (select plano = 'premium' and ate = (((now() at time zone 'America/Sao_Paulo')::date + 26) + interval '1 year')::date from assinaturas where perfil_id = t.i('admin')), (select plano || ' ' || ate from assinaturas where perfil_id = t.i('admin')));

set role authenticated;
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select t.ok('0324: vê o próprio histórico de pagamentos', t.conta('meus_pagamentos()') >= 2);
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.ok('0324: não vê o histórico de outra pessoa', t.conta('meus_pagamentos()') = 0);

-- ===== Meus dados e exclusão após 60 dias (0322) =====
reset role;
insert into t.id(k) values ('tx0'), ('tx1'), ('tx2'), ('tx3'), ('tx4'), ('tx5'), ('tx6'), ('dx');
insert into turmas(id, escola_id, ano_letivo, nome, dono_id, criado_em)
  select t.i('tx' || g), (select id from escolas limit 1), 2027, 'X' || g, t.i('admin'), now() - (10 - g) * interval '1 day' from generate_series(0, 6) g;
insert into alunos(turma_id, nome) values (t.i('tx0'), 'Aluno antigo');
insert into documentos(id, dono_id, titulo) values (t.i('dx'), t.i('admin'), 'Meu documento');
select set_config('t.outras', (select count(*) from turmas where dono_id is distinct from t.i('admin') and not arquivada)::text, false) \g /dev/null
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select t.ok('0322: baixa as próprias turmas, alunos e documentos', jsonb_array_length(meus_dados() -> 'turmas') >= 7 and meus_dados() -> 'alunos' @> '[{"nome":"Aluno antigo"}]' and meus_dados() -> 'documentos' @> '[{"titulo":"Meu documento"}]');
select t.recusa('0322: pessoa não roda a rotina', $$select rotina_planos()$$, 'permission denied');
select t.recusa('0322: pessoa não apaga dados de outra', $$select excluir_excedente(gen_random_uuid())$$, 'permission denied');
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.ok('0322: outra pessoa não recebe os meus dados', not coalesce(meus_dados() -> 'alunos', '[]') @> '[{"nome":"Aluno antigo"}]');
select t.recusa('0322: só a administração liga a exclusão', $$select ligar_exclusao(true)$$, 'Só a administração');
reset role;
update assinaturas set ate = current_date - 100 where perfil_id = t.i('admin');
select t.ok('0322: desligada, não avisa nem apaga', t.conta('rotina_planos()') = 0);
update planos_config set exclusao = true where id;
select t.ok('0322: primeiro o aviso de 30 dias, sem apagar', (select count(*) = 1 and min(tipo) = '30' and min(excluir_em) >= current_date + 29 from rotina_planos()) and exists (select 1 from documentos where id = t.i('dx')));
select t.ok('0322: cada aviso é marcado uma vez', marcar_aviso(t.i('admin'), current_date - 100, '30') and not marcar_aviso(t.i('admin'), current_date - 100, '30'));
update avisos_exclusao set em = now() - interval '24 days';
select t.ok('0322: depois o aviso de 7 dias', (select min(tipo) = '7' from rotina_planos()));
select marcar_aviso(t.i('admin'), current_date - 100, '7') \g /dev/null
select t.ok('0322: não apaga antes de 7 dias do último aviso', t.conta('rotina_planos()') = 0 and exists (select 1 from documentos where id = t.i('dx')));
update avisos_exclusao set em = now() - interval '8 days' where tipo = '7';
select t.conta('rotina_planos()') \g /dev/null
select t.ok('0322: apaga o que passa do Grátis', not exists (select 1 from documentos where dono_id = t.i('admin')));
select t.ok('0322: ficam 5 turmas ativas, as demais arquivadas com os alunos', (select count(*) filter (where not arquivada) = 5 from turmas where dono_id = t.i('admin')) and exists (select 1 from alunos a join turmas u on u.id = a.turma_id where u.id = t.i('tx0') and u.arquivada));
select t.ok('0322: turmas de outras pessoas não mudam', (select count(*) from turmas where dono_id is distinct from t.i('admin') and not arquivada)::text = current_setting('t.outras'));
update planos_config set exclusao = false where id;

-- ===== 0325: retaguarda, contas =====
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.recusa('retaguarda: professor não lista contas', $$select * from contas_lista()$$, 'administração');
select t.recusa('retaguarda: professor não vê ficha', $$select conta_ficha(t.i('profB'))$$, 'administração');
select t.recusa('retaguarda: professor não bloqueia', $$select bloquear_conta(t.i('profB'), true)$$, 'administração');
select t.recusa('retaguarda: registro de ações é fechado', $$select * from admin_acoes$$, 'permission denied');
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select t.ok('retaguarda: admin lista as contas', (select count(*) from contas_lista()) >= 10);
select t.recusa('retaguarda: administrador não é bloqueado', $$select bloquear_conta(t.i('admin'), true)$$, 'não pode');
select bloquear_conta(t.i('profB'), true) \g /dev/null
select t.ok('retaguarda: conta bloqueada aparece na lista', (select bloqueado from contas_lista() where id = t.i('profB')));
select bloquear_conta(t.i('profB'), false) \g /dev/null
select definir_plano('profB@teste.local', 'premium', null) \g /dev/null
select definir_plano('profB@teste.local', 'gratis', null) \g /dev/null
select t.ok('retaguarda: ações ficam registradas', jsonb_array_length(conta_ficha(t.i('profB'))->'acoes') = 4, (conta_ficha(t.i('profB'))->'acoes')::text);

-- ===== 0327: a equipe da rede entra em cada escola da própria rede =====
reset role;
insert into t.id(k) values ('rgest'), ('rped'), ('rmista'), ('autR'), ('rede2'), ('esc2'), ('t2'), ('tpess');
insert into auth.users(id, email, raw_user_meta_data, email_confirmed_at) select v, k || '@teste.local', jsonb_build_object('nome', k, 'funcao', 'Convite'), now() from t.id where k in ('rgest', 'rped', 'rmista', 'autR');
update perfis set cpf_hash = 'ficticio-' || nome, cpf_mascara = '***', cpf_status = 'ok' where nome in ('rgest', 'rped', 'rmista', 'autR');
update perfis set papel = 'pedagogo', escola_id = null, modo_trabalho = 'rede' where id in (t.i('rgest'), t.i('rped'));
update perfis set papel = 'pedagogo', escola_id = t.i('marinalva'), modo_trabalho = 'rede' where id = t.i('rmista');
update perfis set papel = 'professor', escola_id = null, modo_trabalho = 'autonomo' where id = t.i('autR');
insert into semed_membros(rede_id, perfil_id, setor, nivel) values (t.i('rede'), t.i('rgest'), 'Gestão', 'gestao'), (t.i('rede'), t.i('rped'), 'Ensino', 'pedagogico'), (t.i('rede'), t.i('rmista'), 'Ensino', 'pedagogico');
update escolas set rede_id = t.i('rede') where id = t.i('outra');
insert into redes(id, nome, municipio, uf, tipo) values (t.i('rede2'), 'Rede fictícia', 'Outra Cidade', 'ES', 'municipal');
insert into escolas(id, rede_id, nome, inep, municipio, uf, modo) values (t.i('esc2'), t.i('rede2'), 'Escola de outra rede', '99999999', 'Outra Cidade', 'ES', 'institucional');
insert into turmas(id, escola_id, ano_letivo, nome, serie, turno) values (t.i('t2'), t.i('esc2'), 2025, '6º Z', '6º ano', 'Matutino');
insert into alunos(turma_id, numero, nome) values (t.i('t2'), 1, 'Aluno de outra rede');
insert into atuacoes(perfil_id, escola_id) values (t.i('autR'), t.i('outra'));
insert into turmas(id, escola_id, ano_letivo, nome, serie, turno, dono_id) values (t.i('tpess'), t.i('outra'), 2025, '6º B', '6º ano', 'Matutino', t.i('autR'));
insert into alunos(turma_id, numero, nome) values (t.i('tpess'), 1, 'Aluno da Conta Pessoal');
insert into vinculos(professor_id, turma_id, componente_id) values (t.i('autR'), t.i('tpess'), t.i('MA'));
insert into estudantes(escola_id, nome, matricula, data_nascimento, responsavel_nome, responsavel_parentesco, telefone_1) values (t.i('outra'), 'Estudante fictício', 'F1', '2013-05-05', 'Resp', 'Mãe', '0');
set session_replication_role = replica; -- plano já enviado, sem passar pela abertura do trimestre
insert into planos_trimestrais(professor_id, turma_id, turmas_ids, componente_id, ano_letivo, trimestre, status) values (t.i('profB'), t.i('tb'), array[t.i('tb')], t.i('MA'), 2025, 1, 'enviado');
insert into aberturas_trimestre(escola_id, ano_letivo, trimestre, turno, iniciado, reaberto_em) values (t.i('outra'), 2025, 1, 'Matutino', true, now()) on conflict do nothing;
set session_replication_role = default;
set role authenticated;

select set_config('request.jwt.claim.sub', t.i('rgest')::text, false) \g /dev/null
select t.ok('rede: sem entrar em uma escola, não vê turmas nem alunos', t.conta('turmas') = 0 and t.conta('alunos') = 0 and t.conta('estudantes') = 0);
select t.ok('rede: sem entrar em uma escola, continua com o painel da rede', (select count(*) from painel_rede(t.i('rede'), 2025)) >= 2);
select t.recusa('rede: não entra em escola de outra rede', $$select entrar_escola_rede(t.i('esc2'))$$, 'não está ativa na sua rede');
select t.recusa('rede: não muda a escola direto no perfil', $$update perfis set rede_escola_id = t.i('esc2') where id = auth.uid()$$, 'permission denied');
select entrar_escola_rede(t.i('outra')) \g /dev/null
select t.ok('rede gestão: vê só a escola em que entrou', t.conta($$turmas where escola_id <> t.i('outra')$$) = 0 and t.conta($$alunos where turma_id = t.i('tb')$$) = 1 and t.conta($$alunos where turma_id = t.i('t6')$$) = 0);
select t.ok('rede gestão: não vê Conta Pessoal da mesma escola', t.conta($$turmas where dono_id is not null$$) = 0 and t.conta($$alunos where turma_id = t.i('tpess')$$) = 0 and t.conta($$vinculos where turma_id = t.i('tpess')$$) = 0);
select t.ok('rede gestão: não vê outra rede', t.conta($$alunos where turma_id = t.i('t2')$$) = 0);
select t.ok('rede gestão: acessos informam a escola e o nível', meus_acessos()->>'foco' = t.i('outra')::text and meus_acessos()->>'foco_nivel' = 'gestao');
select t.ok('rede gestão: vê o cadastro dos estudantes', t.conta('estudantes') = 1);
select t.aceita('rede gestão: matricula', $$insert into estudantes(escola_id, nome, matricula, data_nascimento, responsavel_nome, responsavel_parentesco, telefone_1) values (t.i('outra'), 'Novo fictício', 'F2', '2013-05-05', 'Resp', 'Mãe', '0')$$);
select t.recusa('rede gestão: não matricula na escola em que não entrou', $$insert into estudantes(escola_id, nome, matricula, data_nascimento, responsavel_nome, responsavel_parentesco, telefone_1) values (t.i('marinalva'), 'Intruso', 'F3', '2013-05-05', 'Resp', 'Mãe', '0')$$, 'row-level security');
select t.aceita('rede gestão: define o supervisor', $$update turmas set pedagogo_id = t.i('ped') where id = t.i('tb')$$);
select t.aceita('rede gestão: inclui aluno na turma', $$insert into alunos(turma_id, numero, nome) values (t.i('tb'), 2, 'Aluno da rede')$$);
select t.aceita('rede gestão: edita o timbrado', $$select salvar_timbrado(t.i('outra'), null, 'Rua fictícia', null, null)$$);
select t.ok('rede gestão: vê o laudo', (abrir_educacao_especial(t.i('ab'), 2025))->'laudo'->>'descricao' = 'laudo fictício B' and ((abrir_educacao_especial(t.i('ab'), 2025))->>'familia')::boolean);

select set_config('request.jwt.claim.sub', t.i('rped')::text, false) \g /dev/null
select entrar_escola_rede(t.i('outra')) \g /dev/null
select t.ok('rede pedagógico: vê turmas e alunos da escola', t.conta($$alunos where turma_id = t.i('tb')$$) = 2 and t.conta($$turmas where escola_id <> t.i('outra')$$) = 0);
select t.aceita('rede pedagógico: aprova o plano da turma', $$update planos_trimestrais set status = 'aprovado' where turma_id = t.i('tb')$$);
select t.ok('rede pedagógico: atua como pedagogo no PEI', (abrir_educacao_especial(t.i('ab'), 2025)->>'pedagogo')::boolean);
select t.recusa('rede pedagógico: não matricula', $$insert into estudantes(escola_id, nome, matricula, data_nascimento, responsavel_nome, responsavel_parentesco, telefone_1) values (t.i('outra'), 'X', 'F4', '2013-05-05', 'Resp', 'Mãe', '0')$$, 'row-level security');
select t.recusa('rede pedagógico: não inclui aluno na turma', $$insert into alunos(turma_id, numero, nome) values (t.i('tb'), 9, 'X')$$, 'row-level security');
select t.recusa('rede pedagógico: não define supervisor', $$update turmas set pedagogo_id = auth.uid() where id = t.i('tb')$$, 'secretaria escolar');
select t.ok('rede pedagógico: não vê o cadastro com família e saúde', t.conta('estudantes') = 0);
select t.ok('rede pedagógico: abre o PEI sem laudo nem família', x->'laudo' = 'null'::jsonb and not (x->>'familia')::boolean and not (x->>'gestor')::boolean) from abrir_educacao_especial(t.i('ab'), 2025) x;
select t.recusa('rede pedagógico: não grava laudo', $$select salvar_laudo(t.i('ab'), '{"descricao":"x"}')$$, 'equipe gestora');
select t.recusa('rede pedagógico: não grava dado de saúde no PEI', $$select salvar_pei(t.i('ab'), 2025, 1, '{"medicamentos":"sim"}')$$, 'equipe gestora');
select entrar_escola_rede(null) \g /dev/null
select t.ok('rede pedagógico: ao sair da escola, deixa de ver os alunos', t.conta('alunos') = 0);

select set_config('request.jwt.claim.sub', t.i('rmista')::text, false) \g /dev/null
select t.ok('pedagogo que também é da rede: na própria escola, vê a própria escola e o laudo', t.conta($$alunos where turma_id = t.i('t6')$$) > 0 and (abrir_educacao_especial(t.i('a1'), 2025))->'laudo'->>'descricao' is not null);
select entrar_escola_rede(t.i('outra')) \g /dev/null
select t.ok('pedagogo que também é da rede: em outra escola, não mistura turmas', t.conta($$turmas where escola_id = t.i('marinalva')$$) = 0 and t.conta($$alunos where turma_id = t.i('tb')$$) = 2);
select t.ok('pedagogo que também é da rede: em outra escola, não vê laudo', (abrir_educacao_especial(t.i('ab'), 2025))->'laudo' = 'null'::jsonb);
select selecionar_vinculo('rede', null) \g /dev/null
select t.ok('pedagogo que também é da rede: volta à própria escola', t.conta($$turmas where escola_id = t.i('outra')$$) = 0 and t.conta($$alunos where turma_id = t.i('t6')$$) > 0);

select set_config('request.jwt.claim.sub', t.i('ped')::text, false) \g /dev/null
select t.recusa('pedagogo da escola: não entra em outra escola', $$select entrar_escola_rede(t.i('outra'))$$, 'equipe da rede');
select t.ok('pedagogo da escola: continua vendo só a dele, com cadastro e laudo', t.conta($$alunos where turma_id = t.i('tb')$$) = 0 and (abrir_educacao_especial(t.i('a1'), 2025))->'laudo'->>'descricao' is not null);
select set_config('request.jwt.claim.sub', t.i('autR')::text, false) \g /dev/null
select t.ok('Conta Pessoal: o professor continua vendo os próprios alunos', t.conta('alunos') = 1);
reset role;
update escolas set modo = 'avulsa' where id = t.i('outra');
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('rgest')::text, false) \g /dev/null
select t.ok('rede gestão: escola desativada fecha o acesso', t.conta('alunos') = 0 and foco_rede() is null);
reset role;
update escolas set modo = 'institucional' where id = t.i('outra');

-- ===== 0326: retaguarda, assinaturas =====
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.recusa('assinaturas: professor não vê o painel', $$select assinaturas_painel()$$, 'administração');
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select definir_plano('profB@teste.local', 'pago', current_date + 10) \g /dev/null
select t.ok('assinaturas: conta com plano aparece', exists (select 1 from jsonb_array_elements(assinaturas_painel()->'contas') c where c->>'email' = 'profB@teste.local'), assinaturas_painel()::text);
select definir_plano('profB@teste.local', 'gratis', null) \g /dev/null

-- Segunda etapa do administrador (migration 0328): sem fator, nada muda; com fator, exige o código
select t.ok('segunda etapa: sem autenticador o administrador segue como antes', eh_admin());
reset role;
insert into auth.mfa_factors (user_id, status) values (t.i('admin'), 'unverified');
set role authenticated;
select t.ok('segunda etapa: cadastro não concluído não tranca o administrador', eh_admin());
reset role;
update auth.mfa_factors set status = 'verified';
set role authenticated;
select t.ok('segunda etapa: ativada, só a senha não dá poderes de administração', not eh_admin());
select t.recusa('segunda etapa: ativada, lista de contas recusada sem o código', $$select * from contas_lista()$$, 'administração');
select set_config('request.jwt.claims', '{"aal":"aal2"}', false) \g /dev/null
select t.ok('segunda etapa: com o código, administração liberada', eh_admin());
reset role;
delete from auth.mfa_factors;
select set_config('request.jwt.claims', '', false) \g /dev/null
set role authenticated;
select t.ok('segunda etapa: removido o fator (recuperação), volta a entrar só com a senha', eh_admin());

reset role;

-- Foto de perfil (migration 0329): cada conta só alcança o próprio arquivo
grant select, insert, update, delete on storage.objects to authenticated;
select t.ok('0329: pasta de fotos é privada e limitada a 100 KB', not public and file_size_limit = 102400) from storage.buckets where id = 'fotos';
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
insert into storage.objects (bucket_id, name) values ('fotos', t.i('profA')::text || '/foto');
select t.ok('0329: envia e vê a própria foto', count(*) = 1) from storage.objects where bucket_id = 'fotos';
select t.recusa('0329: só um arquivo por conta', $$insert into storage.objects (bucket_id, name) values ('fotos', t.i('profA')::text || '/outra')$$, 'row-level security');
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select t.ok('0329: nem a administração vê a foto de outra pessoa', count(*) = 0) from storage.objects where bucket_id = 'fotos';
select t.recusa('0329: não envia foto no lugar de outra pessoa', $$insert into storage.objects (bucket_id, name) values ('fotos', t.i('profA')::text || '/foto')$$, 'row-level security');
reset role;


-- Migration 0330: melhorias da retaguarda
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.recusa('0330: professor não muda preços', $$select salvar_precos('{}')$$, 'administração');
select t.recusa('0330: professor não exclui conta', $$select excluir_conta(t.i('admin'), 'x@x')$$, 'administração');
select t.recusa('0330: professor não entra em escola', $$select entrar_escola_rede((select escola_id from turmas where dono_id is null limit 1))$$, 'equipe da rede');
select t.recusa('0330: professor não cria aviso geral', $$insert into avisos_gerais (texto, ate) values ('teste', current_date)$$, 'row-level security');
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select t.aceita('0330: administrador salva os preços', $$select salvar_precos('{"pago/mes":10,"pago/tri":28,"pago/ano":105,"premium/mes":20,"premium/tri":57,"premium/ano":213}')$$);
select t.ok('0330: preço novo vale no banco', preco_publico->>'pago/mes' = '10') from precos_publicos() preco_publico;
select t.recusa('0330: preço inválido recusado', $$select salvar_precos('{"pago/mes":0}')$$, 'seis preços');
select t.recusa('0330: regra fora do limite recusada', $$select definir_regras_rede((select id from redes limit 1), '{"media":200}')$$, 'limite');
select t.recusa('0330: conduta positiva não vira negativa', $$select definir_regras_rede((select id from redes limit 1), '{"conduta":{"participou":-2}}')$$, 'sinal');
select t.aceita('0330: administrador salva regras', $$select definir_regras_rede((select id from redes limit 1), '{"media":50,"conduta":{"participou":2}}')$$);
select t.aceita('0330: administrador vê o registro de ações', $$select * from acoes_admin()$$);
select t.recusa('0330: administrador não é excluído', $$select excluir_conta(t.i('admin'), 'x@x')$$, 'administrador');
reset role;
-- Migration 0332: o que o profissional fez na rede não some quando ele sai
select t.ok('0332: professor da rede fica marcado', foi_da_rede) from perfis where id = t.i('profA');
delete from vinculos where professor_id = t.i('profA');
delete from lotacoes where perfil_id = t.i('profA');
update perfis set escola_id = null, foi_da_rede = false where id = t.i('profA');
select t.ok('0332: a marca permanece depois de sair da rede', foi_da_rede) from perfis where id = t.i('profA');
select t.recusa('0332: conta que foi da rede não é apagada, nem direto no banco', $$delete from auth.users where id = t.i('profA')$$, 'fez parte de uma rede');

-- Migration 0333: turma da rede com alunos ou registros não é apagada
select t.recusa('0333: turma da rede com registros não é apagada', $$delete from turmas where id = (select turma_id from alunos a join turmas x on x.id = a.turma_id where x.dono_id is null limit 1)$$, 'não podem ser apagados');
insert into turmas select (jsonb_populate_record(t, '{"id":"33333333-3333-3333-3333-333333333333","nome":"VAZIA"}')).* from turmas t where dono_id is null limit 1;
select t.aceita('0333: turma vazia ainda pode ser apagada', $$delete from turmas where id = '33333333-3333-3333-3333-333333333333'$$);

-- Migration 0334: aluno da rede nunca é apagado; transferência leva o histórico
create temp table tr as select a.id aluno, o.escola_id origem, o.id turma from alunos a join turmas o on o.id = a.turma_id
  where o.dono_id is null and a.ativo and exists (select 1 from escolas e where e.id = o.escola_id and e.rede_id is not null) limit 1;
grant select on tr to authenticated;
insert into acompanhamentos (turma_id, aluno_id, data, objetivo, material, atividade, observacao, autor_id) select turma, aluno, current_date, 'Teste 0334', 'Livro', 'Leitura', 'Acompanhar a leitura', t.i('admin') from tr;
select t.recusa('0334: aluno da rede não é apagado, nem direto no banco', $$delete from alunos where id = (select aluno from tr)$$, 'nunca é apagado');
insert into escolas select (jsonb_populate_record(e, '{"id":"44444444-4444-4444-4444-444444444444","nome":"ESCOLA DESTINO","inep":null}')).* from escolas e join tr on e.id = tr.origem;
insert into turmas select (jsonb_populate_record(x, '{"id":"55555555-5555-5555-5555-555555555555","escola_id":"44444444-4444-4444-4444-444444444444","pedagogo_id":null,"orientador_id":null,"origem_id":null}')).* from turmas x join tr on x.id = tr.turma;
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.recusa('0334: professor não transfere', $$select transferir_aluno((select aluno from tr), '55555555-5555-5555-5555-555555555555')$$, 'secretaria');
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select t.aceita('0334: transfere dentro da rede', $$select transferir_aluno((select aluno from tr), '55555555-5555-5555-5555-555555555555')$$);
reset role;
select t.ok('0334: inativo na origem', not ativo) from alunos where id = (select aluno from tr);
select t.ok('0334: ativo no destino, ligado ao registro anterior', count(*) = 1) from alunos where turma_id = '55555555-5555-5555-5555-555555555555' and ativo and origem_id = (select aluno from tr);
set role authenticated;
select t.ok('0334: histórico da origem aparece no destino', historico_aluno(a.id)::text like '%' || tr.aluno || '%') from alunos a, tr where a.origem_id = tr.aluno;
select t.ok('0334: intervenção da origem aparece no destino', exists (select 1 from registros_anteriores(a.id) where texto like 'Teste 0334%')) from alunos a, tr where a.origem_id = tr.aluno;
select t.recusa('0334: transferido não é reativado na origem', $$update alunos set ativo = true where id = (select aluno from tr)$$, 'transferido');
reset role;
insert into escola_anos (escola_id, ano, situacao) select origem, x.ano_letivo, 'encerrado' from tr join turmas x on x.id = tr.turma on conflict (escola_id, ano) do update set situacao = 'encerrado';
select t.recusa('0334: ano encerrado, registros da turma ficam no arquivo', $$delete from acompanhamentos where aluno_id = (select aluno from tr)$$, 'arquivo');

-- Migration 0335: situação com data, matrícula depois do início e avanço
insert into escolas select (jsonb_populate_record(e, '{"id":"66666666-6666-6666-6666-666666666666","nome":"ESCOLA 0335","inep":null}')).* from escolas e join tr on e.id = tr.origem;
insert into turmas select (jsonb_populate_record(x, '{"id":"77777777-7777-7777-7777-777777777777","escola_id":"66666666-6666-6666-6666-666666666666","nome":"6 TESTE X","serie":"6º ano","liberada":true,"data_simulada":null,"pedagogo_id":null,"orientador_id":null,"origem_id":null}')).* from turmas x join tr on x.id = tr.turma;
insert into turmas select (jsonb_populate_record(x, '{"id":"88888888-8888-8888-8888-888888888888","nome":"7 TESTE X","serie":"7º ano"}')).* from turmas x where id = '77777777-7777-7777-7777-777777777777';
insert into trimestres (rede_id, ano_letivo, numero, inicio, fim)
  select e.rede_id, t.ano_letivo, 1, date '2027-02-11', date '2027-05-21' from turmas t join escolas e on e.id = t.escola_id where t.id = '77777777-7777-7777-7777-777777777777'
  on conflict do nothing;
update turmas set ano_letivo = 2027 where id in ('77777777-7777-7777-7777-777777777777','88888888-8888-8888-8888-888888888888');
update trimestres x set inicio = '2027-02-11', fim = '2027-05-21' from escolas e where e.rede_id = x.rede_id and e.id = '66666666-6666-6666-6666-666666666666' and x.ano_letivo = 2027 and x.numero = 1;
insert into trimestres (rede_id, ano_letivo, numero, inicio, fim) select e.rede_id, 2027, 1, '2027-02-11', '2027-05-21' from escolas e where e.id = '66666666-6666-6666-6666-666666666666'
  and not exists (select 1 from trimestres x where x.rede_id = e.rede_id and x.ano_letivo = 2027 and x.numero = 1);
update turmas set data_simulada = '2027-02-01' where id = '77777777-7777-7777-7777-777777777777';
insert into alunos (turma_id, nome, numero) values ('77777777-7777-7777-7777-777777777777','BRUNO DA LISTA',1), ('77777777-7777-7777-7777-777777777777','CAIO DA LISTA',2);
update turmas set data_simulada = '2027-03-10' where id in ('77777777-7777-7777-7777-777777777777','88888888-8888-8888-8888-888888888888');
insert into alunos (turma_id, nome) values ('77777777-7777-7777-7777-777777777777','ANA QUE CHEGOU');
select renumerar_turma('77777777-7777-7777-7777-777777777777');
select t.ok('0335: matrícula depois do início fica no fim, com a data', numero = 3 and matriculado_em = '2027-03-10') from alunos where nome = 'ANA QUE CHEGOU';
select t.ok('0335: lista inicial sem data de matrícula', count(*) = 2) from alunos where turma_id = '77777777-7777-7777-7777-777777777777' and matriculado_em is null;
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.recusa('0335: professor não marca desistência', $$select marcar_desistente((select id from alunos where nome = 'CAIO DA LISTA'))$$, 'Aluno não encontrado');
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select t.recusa('0335: data futura recusada', $$select marcar_desistente((select id from alunos where nome = 'CAIO DA LISTA'), '2027-04-01')$$, 'futura');
select t.aceita('0335: secretaria marca desistência', $$select marcar_desistente((select id from alunos where nome = 'CAIO DA LISTA'), '2027-03-05')$$);
select t.recusa('0335: avanço com turma errada recusado', $$select avancar_aluno((select id from alunos where nome = 'BRUNO DA LISTA'), '77777777-7777-7777-7777-777777777777')$$, 'série seguinte');
select t.aceita('0335: avança e leva as notas', format($$select avancar_aluno((select id from alunos where nome = 'BRUNO DA LISTA'), '88888888-8888-8888-8888-888888888888', '2027-03-09', '[{"componente_id":"%s","trimestre":1,"nota":12,"faltas":2}]')$$, (select id from componentes where codigo = 'MA' limit 1)));
reset role;
select t.ok('0335: desistente com data', not ativo and situacao = 'desistente' and situacao_em = '2027-03-05') from alunos where nome = 'CAIO DA LISTA';
select t.ok('0335: avançado na origem e ativo na série seguinte com a nota', n.nota = 12 and n.faltas = 2) from alunos a join alunos o on o.id = a.origem_id join notas_iniciais n on n.aluno_id = a.id
  where o.nome = 'BRUNO DA LISTA' and o.situacao = 'avancado' and a.ativo and a.turma_id = '88888888-8888-8888-8888-888888888888';

-- Cada rede com o seu regimento
update redes set movimento = '{"reposicionado":{"ativo":false},"avancado":{"ate_trimestre":1,"um_por_ano":true}}'
 where id = (select rede_id from escolas where id = '66666666-6666-6666-6666-666666666666');
set role authenticated;
select t.ok('0335: rede que não usa um tipo não oferece turma', not exists (select 1 from turmas_para_avancar(a.id, 'reposicionado'))) from alunos a where a.nome = 'ANA QUE CHEGOU';
reset role;
update turmas set data_simulada = '2027-06-10' where id = '77777777-7777-7777-7777-777777777777';
set role authenticated;
select t.recusa('0335: avanço depois do 1º trimestre recusado na rede que limita', $$select avancar_aluno((select id from alunos where nome = 'ANA QUE CHEGOU'), '88888888-8888-8888-8888-888888888888', '2027-06-01')$$, 'trimestre');
reset role;
update turmas set data_simulada = '2027-03-10' where id = '77777777-7777-7777-7777-777777777777';
update redes set movimento = null where id = (select rede_id from escolas where id = '66666666-6666-6666-6666-666666666666');

-- Classificação, reclassificação e reposicionamento
set role authenticated;
select t.aceita('0335: registra abandono separado da desistência', $$select marcar_desistente((select id from alunos where nome = 'BRUNO DA LISTA' and ativo), '2027-03-10', 'abandono')$$);
select t.aceita('0335: classificação confirma a turma atual', $$select avancar_aluno((select id from alunos where nome = 'ANA QUE CHEGOU'), '77777777-7777-7777-7777-777777777777', '2027-03-10', '[]', 'classificado')$$);
select t.recusa('0335: reclassificação na mesma turma recusada', $$select avancar_aluno((select id from alunos where nome = 'ANA QUE CHEGOU'), '77777777-7777-7777-7777-777777777777', null, '[]', 'reclassificado')$$, 'não permitida');
select t.aceita('0335: reposiciona em série acima', $$select avancar_aluno((select id from alunos where nome = 'ANA QUE CHEGOU'), '88888888-8888-8888-8888-888888888888', '2027-03-10', '[]', 'reposicionado')$$);
reset role;
select t.ok('0335: reposicionado na origem e registrado no destino', o.situacao = 'reposicionado' and a.entrada_como = 'reposicionado' and a.ativo) from alunos a join alunos o on o.id = a.origem_id where o.nome = 'ANA QUE CHEGOU';

-- Migration 0336: cadeia de matrículas, data dentro do ano letivo e travas por rede
reset role;
insert into alunos (turma_id, nome) values ('77777777-7777-7777-7777-777777777777','DUDA DA CADEIA'), ('77777777-7777-7777-7777-777777777777','EVA DAS TRAVAS');
update redes set movimento = '{"reclassificado":{"so_transferido":true},"reposicionado":{"atraso_minimo":2}}'
 where id = (select rede_id from escolas where id = '66666666-6666-6666-6666-666666666666');
set role authenticated;
select t.recusa('0336: data antes do ano letivo recusada', $$select marcar_desistente((select id from alunos where nome = 'EVA DAS TRAVAS'), '2026-12-31')$$, 'ano letivo');
select t.recusa('0336: reclassificação sem transferência recusada', $$select avancar_aluno((select id from alunos where nome = 'EVA DAS TRAVAS'), '88888888-8888-8888-8888-888888888888', null, '[]', 'reclassificado')$$, 'veio por transferência');
select t.recusa('0336: reposicionamento sem data de nascimento recusado', $$select avancar_aluno((select id from alunos where nome = 'EVA DAS TRAVAS'), '88888888-8888-8888-8888-888888888888', null, '[]', 'reposicionado')$$, 'nascimento');
reset role;
update alunos set nascimento = '2015-01-01' where nome = 'EVA DAS TRAVAS';
set role authenticated;
select t.recusa('0336: reposicionamento com atraso menor que 2 anos recusado', $$select avancar_aluno((select id from alunos where nome = 'EVA DAS TRAVAS'), '88888888-8888-8888-8888-888888888888', null, '[]', 'reposicionado')$$, 'atraso');
reset role;
update alunos set nascimento = '2014-01-01' where nome = 'EVA DAS TRAVAS';
set role authenticated;
select t.aceita('0336: reposicionamento com 2 anos de atraso', $$select avancar_aluno((select id from alunos where nome = 'EVA DAS TRAVAS'), '88888888-8888-8888-8888-888888888888', null, '[]', 'reposicionado')$$);
select t.aceita('0336: classifica o aluno', $$select avancar_aluno((select id from alunos where nome = 'DUDA DA CADEIA'), '88888888-8888-8888-8888-888888888888', null, '[]', 'classificado')$$);
reset role;
update redes set movimento = null where id = (select rede_id from escolas where id = '66666666-6666-6666-6666-666666666666');
set role authenticated;
select t.aceita('0336: segunda mudança, rede sem trava', $$select avancar_aluno((select id from alunos where nome = 'DUDA DA CADEIA' and ativo), '77777777-7777-7777-7777-777777777777', null, '[]', 'reclassificado')$$);
select t.recusa('0336: primeira matrícula não reativa após duas mudanças', $$update alunos set ativo = true where nome = 'DUDA DA CADEIA' and turma_id = '77777777-7777-7777-7777-777777777777' and situacao = 'classificado'$$, 'outra turma');
reset role;

-- Migration 0341: inscrição de Tester, contador, busca de convite e exclusão da própria conta
reset role;
set role anon;
select t.ok('0341: contador público traz os três programas', jsonb_array_length(vagas_programas()) = 3);
select t.ok('0341: visitante se inscreve como Tester', inscrever_tester('Pessoa Inscrita', 'Inscrita@teste.local', -20.6710, -40.4976, 30, true) = 'ok');
select t.ok('0341: e-mail repetido responde igual', inscrever_tester('Pessoa Inscrita', 'inscrita@teste.local', -20.6710, -40.4976, 30, true) = 'ok');
select t.recusa('0341: sem concordar não inscreve', $$select inscrever_tester('Outra Pessoa', 'o@teste.local', -20.6710, -40.4976, 30, false)$$, 'concordar');
select t.recusa('0341: e-mail inválido recusado', $$select inscrever_tester('Outra Pessoa', 'x', -20.6710, -40.4976, 30, true)$$, 'campos');
select t.recusa('0345: localização imprecisa recusada', $$select inscrever_tester('Outra Pessoa', 'o@teste.local', -20.6710, -40.4976, 20000, true)$$, 'localização');
select t.recusa('0345: fora do Espírito Santo', $$select inscrever_tester('Outra Pessoa', 'o@teste.local', -22.9, -43.2, 30, true)$$, 'Espírito Santo');
select t.ok('0345: Guarapari pela localização, cota 100', local_tester(-20.6710, -40.4976) = '{"municipio": "Guarapari", "vagas": 100}'::jsonb);
select t.ok('0345: Vitória pela localização', local_tester(-20.3155, -40.3128)->>'municipio' = 'Vitória');
select t.ok('0345: dentro da cota de uma cidade pequena', inscrever_tester('Primeira Pessoa', 'p1@teste.local', -20.6197, -41.6894, 30, true) = 'ok');
select t.ok('0345: acima da cota vai para a espera', inscrever_tester('Segunda Pessoa', 'p2@teste.local', -20.6197, -41.6894, 30, true) = 'espera');
select t.recusa('0341: visitante não lê as inscrições', $$select * from inscricoes_tester$$, 'permission denied');
select t.recusa('0341: visitante não exclui conta', $$select excluir_minha_conta('x')$$, 'permission denied');
reset role;
select t.ok('0341: uma inscrição por e-mail', t.conta('inscricoes_tester') = 3);
select t.ok('0345: cotas somam 500, 78 municípios com área', (select sum(vagas) from cotas_tester) = 500 and (select count(distinct municipio) from municipios_es_area) = 78 and cota_tester('RJ', 'Guarapari') = 0);
set role authenticated;
select set_config('request.jwt.claim.sub', t.i('profA')::text, false) \g /dev/null
select t.recusa('0341: conta da rede não se exclui', format('select excluir_minha_conta(%L)', t.email_de('profA')), 'rede');
select t.recusa('0341: professor não vê inscrições', $$select inscricoes_painel()$$, 'administração');
select t.recusa('0341: quem não é Tester não aparece na busca', $$select publicar_convite('ES', 'Guarapari', 'eu@x')$$, 'Testers');
select set_config('request.jwt.claim.sub', t.i('auto')::text, false) \g /dev/null
select t.recusa('0341: e-mail errado não exclui', $$select excluir_minha_conta('errado@x')$$, 'não confere');
select t.ok('0341: Conta Pessoal tem turma antes', t.conta('turmas where dono_id = auth.uid()') > 0);
select t.aceita('0341: a própria pessoa exclui a Conta Pessoal', format('select excluir_minha_conta(%L)', t.email_de('auto')));
reset role;
select t.ok('0341: conta, turmas e documentos apagados', t.conta($$auth.users where id = t.i('auto')$$) = 0 and t.conta($$turmas where dono_id = t.i('auto')$$) = 0 and t.conta($$documentos where dono_id = t.i('auto')$$) = 0);
select t.ok('0341: a turma da rede continua', t.conta($$turmas where id = t.i('t6')$$) = 1);

-- ===== Rede DUCAI (0342) e Biblioteca (0344) =====
reset role;
insert into t.id(k) values ('c1'), ('c2'), ('c3'), ('c4'), ('cx');
insert into auth.users(id, email, raw_user_meta_data, email_confirmed_at) select v, k || '@teste.local', jsonb_build_object('nome', k, 'funcao', 'individual'), now() from t.id where k in ('c1','c2','c3','c4','cx');
update perfis set cpf_hash = 'ficticio-' || nome, cpf_mascara = '***', cpf_status = 'ok' where id in (t.i('c1'), t.i('c2'), t.i('c3'), t.i('c4'));
update perfis set papel = 'professor' where id in (t.i('c1'), t.i('c2'), t.i('c3'), t.i('c4')); update perfis set papel = 'pendente' where id = t.i('cx');
insert into t.id select 'cocri', id from com_comunidades where privada; insert into t.id select 'cmat', id from com_comunidades where nome = 'Matemática';
grant insert, update on t.id to authenticated;
create function t.sou(text) returns void language sql as $$select set_config('request.jwt.claim.sub', t.i($1)::text, false)$$;
grant execute on function t.sou(text) to authenticated;
set role authenticated;
select t.sou('cx') \g /dev/null
select t.recusa('comunidade: conta não liberada não entra', $$select com_salvar_perfil('{"nome":"Fulano"}', true)$$, 'liberada');
select t.sou('c1') \g /dev/null
select t.recusa('comunidade: não lê sem entrar', 'select com_feed()', 'Entre na Rede');
select t.recusa('comunidade: não entra sem aceitar as regras', $$select com_salvar_perfil('{"nome":"Ana Prof"}')$$, 'aceite');
select t.aceita('comunidade: entra', $$select com_salvar_perfil('{"nome":"Ana Prof","uf":"ES","municipio":"Guarapari","formacao":"Letras","componentes":["Matemática"],"ocultos":["local"]}', true)$$);
select t.recusa('comunidade: Lattes só do site oficial', $$select com_salvar_perfil('{"nome":"Ana Prof","lattes":"http://golpe.com/1"}')$$, 'Lattes');
select t.recusa('comunidade: tabela não abre direto: ' || x, 'select 1 from ' || x || ' limit 1', 'permission denied') from unnest(array['com_perfis','com_posts','com_comentarios','com_denuncias','com_bloqueios','com_membros','com_marcas','com_comunidades']) x;
select t.recusa('comunidade: função interna fechada', $$select com_cartao(t.i('c1'))$$, 'permission denied');
select t.aceita('comunidade: publica pergunta', $$insert into t.id select 'p1', com_publicar(null, 'pergunta', t.i('cmat'), 'Como ensinar frações?', 'Turma do 6º ano, 2024 a 2025')$$);
select t.recusa('comunidade: recusa CPF no texto', $$select com_publicar(null, 'conversa', null, null, 'O CPF é 123.456.789-09')$$, 'Retire o CPF');
select t.recusa('comunidade: recusa telefone no texto', $$select com_publicar(null, 'conversa', null, null, 'Ligue (27) 99999-8888')$$, 'telefone');
select t.recusa('comunidade: relato incompleto', $$select com_publicar(null, 'relato', null, 'Tema', '', '{"contexto":"x"}')$$, 'No relato');
select t.aceita('comunidade: publica relato', $$insert into t.id select 'p2', com_publicar(null, 'relato', null, 'Jogo de frações', '', '{"contexto":"6º ano","estrategia":"jogo","resultado":"mais participação","x":"y"}')$$);
select t.recusa('comunidade: privada recusa quem não é convidado', $$select com_participar(t.i('cocri'), true)$$, 'convidados');
select t.recusa('comunidade: não publica na privada sem convite', $$select com_publicar(null, 'conversa', t.i('cocri'), null, 'oi gente')$$, 'Escolha');
select t.recusa('moderação: professor não abre', 'select com_moderacao()', 'administração');
select t.recusa('moderação: professor não decide', $$select com_moderar('post', t.i('p1'), 'manter')$$, 'administração');
select t.sou('c2') \g /dev/null
select com_salvar_perfil('{"nome":"Bia Prof"}', true) \g /dev/null
select t.ok('perfil: campo escondido não sai', com_pessoa(t.i('c1'))->>'local' is null and com_pessoa(t.i('c1'))->>'formacao' = 'Letras' and com_feed()->0->'autor'->>'local' is null);
select t.ok('perfil: a busca não entrega campo escondido', jsonb_array_length(com_pessoas('Guarapari')) = 0 and jsonb_array_length(com_pessoas(null, 'ES')) = 0 and jsonb_array_length(com_pessoas('Ana')) = 1);
select t.ok('mural: filtros e busca', jsonb_array_length(com_feed()) = 2 and jsonb_array_length(com_feed('todas', 'relato')) = 1 and jsonb_array_length(com_feed('todas', null, null, null, 'participação')) = 1 and jsonb_array_length(com_feed('todas', null, null, null, '%')) = 0);
select t.aceita('resposta: publica', $$insert into t.id select 'r1', com_comentar(t.i('p1'), 'Use tiras de papel.')$$);
select t.recusa('publicação: não edita a de outro', $$select com_publicar(t.i('p1'), 'pergunta', null, 'x', 'mudei')$$, 'não pode ser editada');
select t.recusa('publicação: não apaga a de outro', $$select com_apagar('post', t.i('p1'))$$, 'Não encontrado');
select t.recusa('ajudou: só quem perguntou marca', $$select com_ajudou(t.i('p1'), t.i('r1'))$$, 'Só quem');
select com_marcar(t.i('p1'), 'salvo', true) \g /dev/null
select t.ok('salvos: só os meus', jsonb_array_length(com_feed('salvas')) = 1);
select t.sou('c1') \g /dev/null
select t.ok('sino: avisa resposta nova', (com_avisos()->0->>'n')::int = 1);
select com_ajudou(t.i('p1'), t.i('r1')) \g /dev/null
select t.ok('ajudou: marcada', com_abrir(t.i('p1'))->>'util_id' = t.i('r1')::text);
select t.ok('sino: abrir limpa o aviso', jsonb_array_length(com_avisos()) = 0);
select com_bloquear(t.i('c2'), true) \g /dev/null
select t.ok('bloqueio: some para quem bloqueou', com_pessoa(t.i('c2')) is null and jsonb_array_length(com_abrir(t.i('p1'))->'respostas') = 0);
select t.sou('c2') \g /dev/null
select t.ok('bloqueio: some também para o bloqueado', com_abrir(t.i('p1')) is null and jsonb_array_length(com_feed()) = 0);
select t.recusa('bloqueio: não responde', $$select com_comentar(t.i('p1'), 'oi')$$, 'disponível');
select t.sou('c1') \g /dev/null
select com_bloquear(t.i('c2'), false) \g /dev/null
select t.sou('c2') \g /dev/null
select com_denunciar('post', t.i('p1'), 'outro') \g /dev/null
select com_denunciar('post', t.i('p1'), 'outro') \g /dev/null
select t.ok('denúncia: a mesma pessoa conta uma vez e não derruba', com_abrir(t.i('p1')) is not null);
select com_denunciar('post', t.i('p2'), 'estudante') \g /dev/null
select t.ok('denúncia: exposição de estudante sai do ar na hora', com_abrir(t.i('p2')) is null);
select t.sou('c1') \g /dev/null
select t.ok('denúncia: o autor vê o motivo', com_abrir(t.i('p2'))->>'oculto_motivo' like 'Em análise%');
select t.recusa('denúncia: autor não edita o que está em análise', $$select com_publicar(t.i('p2'), 'relato', null, 'Tema', '', '{"contexto":"x","estrategia":"y","resultado":"z"}')$$, 'não pode ser editada');
select t.sou('admin') \g /dev/null
select t.ok('moderação: admin vê as denúncias, sem quem denunciou', jsonb_array_length(com_moderacao()->'denuncias') = 2 and com_moderacao()::text not like '%' || t.i('c2') || '%' and com_pendentes() = 2);
select t.recusa('moderação: ocultar exige motivo', $$select com_moderar('post', t.i('p1'), 'ocultar')$$, 'motivo');
select com_moderar('post', t.i('p2'), 'manter') \g /dev/null
select t.recusa('comunidade privada: convite só para quem entrou', $$select com_convidar(t.i('cocri'), 'c3@teste.local')$$, 'ainda não entrou');
select com_convidar(t.i('cocri'), 'c1@teste.local') \g /dev/null
select com_salvar_comunidade(t.i('cocri'), 'Cocriadores', '', 'interesse', false, true) \g /dev/null
select t.sou('c1') \g /dev/null
select t.aceita('comunidade privada: convidado publica', $$insert into t.id select 'p3', com_publicar(null, 'conversa', t.i('cocri'), null, 'Só para nós')$$);
select t.sou('c2') \g /dev/null
select t.ok('comunidade privada: não aparece para os outros', com_abrir(t.i('p3')) is null and com_feed()::text not like '%Só para nós%' and com_lista_comunidades()::text not like '%Cocriadores%' and com_abrir(t.i('p2')) is not null);
select t.recusa('comunidade privada: não marca nem denuncia', $$select com_marcar(t.i('p3'), 'gostei', true)$$, 'disponível');
select t.sou('admin') \g /dev/null
select com_moderar('perfil', t.i('c1'), 'suspender', 'Teste') \g /dev/null
select t.sou('c1') \g /dev/null
select t.recusa('suspensão: não publica', $$select com_publicar(null, 'conversa', null, null, 'oi gente')$$, 'Entre na Rede');
select com_sair() \g /dev/null
select t.ok('suspensão: sair não apaga a suspensão', com_meu()->'perfil'->>'suspenso_em' is not null);
select t.recusa('suspensão: não entra de novo', $$select com_salvar_perfil('{"nome":"Ana Prof"}', true)$$, 'Entre na Rede');
select t.sou('c2') \g /dev/null
select t.ok('suspensão: some para os outros', jsonb_array_length(com_feed()) = 0);
select com_sair() \g /dev/null
reset role;
select t.ok('sair: apaga perfil e publicações', not exists (select 1 from com_perfis where id = t.i('c2')) and not exists (select 1 from com_comentarios where autor_id = t.i('c2')));
set role authenticated;

-- ===== Conta sem escola e visitante =====
select set_config('request.jwt.claim.sub', t.i('solto')::text, false) \g /dev/null
select t.ok('conta sem escola: não vê ' || x, t.conta(x) = 0) from unnest(array['alunos', 'notas_lancamentos', 'diario_faltas', 'registros_conduta', 'vinculos', 'lotacoes']) x;
select t.recusa('uso do banco: só o admin vê', $$select uso_banco()$$, 'administração');
select set_config('request.jwt.claim.sub', t.i('admin')::text, false) \g /dev/null
select t.ok('uso do banco: admin vê', (uso_banco()->>'bytes')::bigint > 0);
select t.ok('indicadores: contam só turmas reais', (indicadores_piloto(t.i('marinalva'), 2025)->>'chamadas')::int = 2);
reset role; set role anon;
select set_config('request.jwt.claim.sub', '', false) \g /dev/null
select t.recusa('visitante: não lê ' || x, 'select 1 from ' || x || ' limit 1', 'permission denied') from unnest(array['alunos', 'estudantes', 'perfis', 'notas_lancamentos', 'diario_faltas', 'alunos_laudos', 'alunos_pei', 'registros_conduta', 'acessos_sensiveis', 'pei_historico', 'alunos_aee', 'evidencias', 'intervencoes', 'coerencia_decisoes', 'sala_atividades', 'sala_placares', 'documentos', 'documento_acessos', 'documento_imagens', 'pulso_respostas', 'com_perfis', 'com_posts']) x;
select t.recusa('visitante: não executa ' || x, 'select ' || x, 'permission denied') from unnest(array['uso_banco()', $$salvar_laudo(t.i('a1'), '{}')$$, $$abrir_educacao_especial(t.i('a1'), 2025)$$, $$salvar_pei(t.i('a1'), 2025, 1, '{}')$$, $$pei_turmas(2025)$$, $$definir_aee(t.i('a1'), null)$$, $$indicadores_piloto(t.i('marinalva'), 2025)$$, 'meus_documentos()', 'minha_jornada(2025)', 'com_feed()', 'com_pessoas()', 'com_moderacao()']) x;
reset role;


-- Materiais: cópia só com o conteúdo pedagógico, só do próprio autor, com autorização
select t.sou('profA') \g /dev/null
insert into t.id select 'atv', gen_random_uuid();
reset role;
insert into sala_atividades(id, autor_id, titulo, componente_id, ano, palavras) values (t.i('atv'), t.i('profA'), 'Frações em jogo', t.i('MA'), 6, '[{"palavra":"metade","dicas":["um de dois"]}]');
set role authenticated;
select t.sou('profA2') \g /dev/null
select com_salvar_perfil('{"nome":"Bia Prof"}', true) \g /dev/null
select t.sou('profA') \g /dev/null
select com_salvar_perfil('{"nome":"Ana Prof"}', true) \g /dev/null
select t.sou('profA2') \g /dev/null
select t.recusa('material: não compartilha o de outro', $$select com_compartilhar('atividade', t.i('atv'), '', true)$$, 'Só quem criou');
select t.sou('profA') \g /dev/null
select t.recusa('material: exige autorização', $$select com_compartilhar('atividade', t.i('atv'))$$, 'autorização');
select t.recusa('material: não publica pela caixa de texto', $$select com_publicar(null, 'material', null, 'x', 'texto')$$, 'onde ele foi criado');
select t.aceita('material: compartilha atividade', $$insert into t.id select 'm1', com_compartilhar('atividade', t.i('atv'), 'Funcionou bem', true)$$);
select t.sou('profA2') \g /dev/null
select t.ok('material: colega vê e recebe a cópia', com_abrir(t.i('m1'))->'anexo'->'palavras'->0->>'palavra' = 'metade' and com_feed('todas', 'material')->0->'material'->>'tipo' = 'atividade' and com_feed('todas', 'material')->0->'anexo' is null);
reset role;

-- ===== Cidade Cidadã =====
reset role;
set session_replication_role = replica;
insert into alunos(turma_id, numero, nome, codigo_acesso) values (t.i('t6'), 20, 'José Antônio da Conceição', 'J20C-T7');
insert into vinculos(professor_id, turma_id, componente_id) values (t.i('profA'), t.i('t6'), t.i('MA')) on conflict do nothing;
reset session_replication_role;
insert into t.id(k) values ('cid');
set role authenticated;
select t.sou('profB') \g /dev/null
select t.recusa('cidade: não abre sessão em turma de outro', $$insert into cidade_sessoes(turma_id) values (t.i('t6'))$$);
select t.sou('profA') \g /dev/null
select t.aceita('cidade: professor abre sessão', $$insert into cidade_sessoes(id, turma_id, codigo) values (t.i('cid'), t.i('t6'), 'abc123')$$);
reset role; set role anon;
select t.recusa('cidade: visitante não lê participantes', $$select * from cidade_participantes$$, 'permission');
select t.recusa('cidade: visitante não lê alunos da sessão', $$select * from cidade_sessoes$$, 'permission');
select t.recusa('cidade: código de fora da turma', $$select cidade_entrar_codigo('abc123', 'Z9Z-ZZZZ', 'ap1')$$, 'Código não encontrado');
reset role;
select set_config('t.cod', codigo_acesso, false) from alunos where nome ilike 'Jos%Concei%' and turma_id = t.i('t6') limit 1 \g /dev/null
set role anon;
select t.ok('cidade: entra pelo código, sem hífen e minúsculo', cidade_entrar_codigo('ABC123', lower(replace(current_setting('t.cod'), '-', '')), 'ap1')->>'aluno' = 'José');
select t.ok('cidade: outro aparelho não usa o mesmo código', cidade_entrar_codigo('abc123', current_setting('t.cod'), 'ap2')->>'erro' like '%outro aparelho%');
select t.ok('cidade: o mesmo aparelho volta', cidade_entrar_codigo('abc123', current_setting('t.cod'), 'ap1')->>'token' is not null);
reset role;
insert into t.id select 'tk', token from cidade_participantes where sessao_id = t.i('cid');
set role anon;
reset role; alter table alunos disable trigger trava_ano; -- a turma de teste está num ano já encerrado
set role authenticated;
select t.sou('profA') \g /dev/null
select t.aceita('cidade: professor libera o aparelho', $$select liberar_aparelho('cidade', t.i('cid'), (select aluno_id from cidade_participantes where sessao_id = t.i('cid') limit 1))$$);
select t.ok('professor troca o código do aluno', novo_codigo_aluno((select aluno_id from cidade_participantes where sessao_id = t.i('cid') limit 1)) <> current_setting('t.cod'));
reset role; set role anon;
select t.recusa('cidade: código antigo não vale', $$select cidade_entrar_codigo('abc123', current_setting('t.cod'), 'ap3')$$, 'Código não encontrado');
select t.recusa('visitante não troca código', $$select novo_codigo_aluno(t.i('cid'))$$, 'permission');
reset role; alter table alunos enable trigger trava_ano;
select set_config('t.cod', codigo_acesso, false) from alunos where nome ilike 'Jos%Concei%' and turma_id = t.i('t6') limit 1 \g /dev/null
set role anon;
select t.ok('cidade: máximo 1000', (cidade_salvar(t.i('tk'), (select jsonb_object_agg(n, '{"a":true}'::jsonb) from generate_series(1, 12) n), array(select generate_series(1, 30)), array(select generate_series(1, 30)))->>'pontos')::int = 1000);
select t.ok('cidade: não refaz missão', cidade_salvar(t.i('tk'), '{"1":{"a":false,"d":true}}')->>'pontos' = '1000');
reset role; set role authenticated;
select t.sou('profA') \g /dev/null
select t.aceita('cidade: professor gera link individual', $$select cidade_link_individual(t.i('cid'), t.i('a1'))$$);
select t.ok('cidade: professor vê os pontos', t.conta('cidade_participantes where pontos = 1000') = 1);
select t.aceita('cidade: professor encerra', $$update cidade_sessoes set situacao = 'encerrada' where id = t.i('cid')$$);
select t.sou('profB') \g /dev/null
select t.ok('cidade: outro professor não vê', t.conta('cidade_participantes') = 0 and t.conta('cidade_sessoes') = 0);
select t.recusa('cidade: outro professor não gera link', $$select cidade_link_individual(t.i('cid'), t.i('a1'))$$, 'não encontrada');
reset role; set role anon;
select t.recusa('cidade: sessão encerrada não recebe aluno', $$select cidade_entrar_codigo('abc123', current_setting('t.cod'), 'ap1')$$, 'não está aberta');
reset role;
insert into t.id(k) values ('exq');
set role authenticated;
select t.sou('profB') \g /dev/null
select t.recusa('expedição: não abre sessão em turma de outro', $$insert into expedicao_sessoes(turma_id) values (t.i('t6'))$$);
select t.sou('profA') \g /dev/null
select t.aceita('expedição: professor abre sessão', $$insert into expedicao_sessoes(id, turma_id, codigo) values (t.i('exq'), t.i('t6'), 'exp123')$$);
reset role; set role anon;
select t.recusa('expedição: visitante não lê participantes', $$select * from expedicao_participantes$$, 'permission');
select t.recusa('expedição: visitante não lê alunos da sessão', $$select * from expedicao_sessoes$$, 'permission');
select t.recusa('expedição: código de fora da turma', $$select expedicao_entrar_codigo('exp123', 'Z9Z-ZZZZ', 'ap1')$$, 'Código não encontrado');
reset role;
select set_config('t.cod', codigo_acesso, false) from alunos where nome ilike 'Jos%Concei%' and turma_id = t.i('t6') limit 1 \g /dev/null
set role anon;
select t.ok('expedição: entra pelo código, sem hífen e minúsculo', expedicao_entrar_codigo('EXP123', lower(replace(current_setting('t.cod'), '-', '')), 'ap1')->>'aluno' = 'José');
select t.ok('expedição: outro aparelho não usa o mesmo código', expedicao_entrar_codigo('exp123', current_setting('t.cod'), 'ap2')->>'erro' like '%outro aparelho%');
select t.ok('expedição: o mesmo aparelho volta', expedicao_entrar_codigo('exp123', current_setting('t.cod'), 'ap1')->>'token' is not null);
reset role;
insert into t.id select 'etk', token from expedicao_participantes where sessao_id = t.i('exq');
set role anon;
select t.ok('expedição: máximo 1000', (expedicao_salvar(t.i('etk'), (select jsonb_object_agg(g, '{"a":true}'::jsonb) from generate_series(1, 12) g))->>'pontos')::int = 1000);
select t.ok('expedição: não refaz missão', expedicao_salvar(t.i('etk'), '{"1":{"a":false}}')->>'pontos' = '1000');
reset role;
create temp table antes as select (select xmin::text from cidade_participantes where token = t.i('tk')) c, (select xmin::text from expedicao_participantes where token = t.i('etk')) e;
grant select on antes to public;
set role anon;
select t.ok('atividades: consulta sem novidade responde', (select cidade_salvar(t.i('tk')) is not null and expedicao_salvar(t.i('etk')) is not null));
reset role;
select t.ok('atividades: linha intacta', (select xmin::text from cidade_participantes where token = t.i('tk')) = (select c from antes) and (select xmin::text from expedicao_participantes where token = t.i('etk')) = (select e from antes));
set role anon;
reset role; set role authenticated;
select t.sou('profA') \g /dev/null
select t.aceita('expedição: professor gera link individual', $$select expedicao_link_individual(t.i('exq'), t.i('a1'))$$);
select t.ok('expedição: professor vê os pontos', t.conta('expedicao_participantes where pontos = 1000') = 1);
reset role; update expedicao_participantes set missoes = jsonb_set(missoes, '{1,a}', 'false') where token = t.i('etk'); set role anon;
select t.aceita('retomada: expedição grava', $$select expedicao_extra(t.i('etk'), 'retomada', '{"1":true,"2":false}'); select expedicao_extra(t.i('etk'), 'retomada', '{"1":false}')$$);
reset role; select t.ok('retomada: expedição, só do erro e a primeira vale', (select extras->'retomada' = '{"1":true}'::jsonb from expedicao_participantes where token = t.i('etk'))); set role authenticated;
reset role; set role anon;
select t.aceita('expedição: aluno salva a cidade', $$select expedicao_extra(t.i('etk'), 'cidade', '{"texto":"ok"}')$$);
select t.aceita('expedição: aluno grava a revisão', $$select expedicao_extra(t.i('etk'), 'rev1', '{"certas":8,"total":10}')$$);
select t.aceita('expedição: segunda jogada', $$select expedicao_extra(t.i('etk'), 'rev1', '{"certas":10,"total":10}')$$);
select t.recusa('expedição: extra com chave estranha', $$select expedicao_extra(t.i('etk'), 'pontos', '1')$$, 'inválidos');
reset role; set role authenticated;
select t.sou('profA') \g /dev/null
select t.ok('expedição: vale o primeiro resultado da revisão', t.conta($$expedicao_participantes where extras->'rev1'->>'certas' = '8'$$) = 1);
select t.ok('expedição: professor vê a cidade', t.conta($$expedicao_participantes where extras->'cidade'->>'texto' = 'ok'$$) = 1);
select t.aceita('expedição: professor encerra', $$update expedicao_sessoes set situacao = 'encerrada' where id = t.i('exq')$$);
select t.sou('profB') \g /dev/null
select t.ok('expedição: outro professor não vê', t.conta('expedicao_participantes') = 0 and t.conta('expedicao_sessoes') = 0);
select t.recusa('expedição: outro professor não gera link', $$select expedicao_link_individual(t.i('exq'), t.i('a1'))$$, 'não encontrada');
reset role;
update expedicao_sessoes set tri = 4 where id = t.i('exq');
set session_replication_role = replica;
insert into vinculos(professor_id, turma_id, componente_id) select t.i('profB'), t.i('t6'), id from componentes where codigo <> 'MA' and not exists (select 1 from vinculos v where v.turma_id = t.i('t6') and v.componente_id = componentes.id) limit 1;
reset session_replication_role;
set role authenticated;
select t.sou('profB') \g /dev/null
select t.ok('expedição: outra disciplina da turma lê as Conexões', t.conta('expedicao_participantes') > 0);
select t.recusa('expedição: código do aluno não é lido', 'select token from expedicao_participantes', 'permission');
reset role;
reset role; set role anon;
select t.recusa('expedição: sessão encerrada não recebe aluno', $$select expedicao_entrar_codigo('exp123', current_setting('t.cod'), 'ap1')$$, 'não está aberta');
reset role;
reset role;
select t.ok('0125: excluir o perfil não apaga sessão (sem cascade a partir de perfis)',
  (select string_agg(confdeltype::text, '') from pg_constraint where conname in ('cidade_sessoes_autor_id_fkey', 'expedicao_sessoes_autor_id_fkey')) = 'nn');
set role authenticated;
select t.sou('profA') \g /dev/null
select t.recusa('0125: ninguém apaga sessão', $$delete from cidade_sessoes$$, 'permission');

-- ===== Biblioteca de materiais (0344) =====
reset role;
insert into t.id(k) values ('b1'), ('b2');
insert into auth.users(id, email, raw_user_meta_data, email_confirmed_at) select v, k || '@teste.local', jsonb_build_object('nome', k, 'funcao', 'individual'), now() from t.id where k in ('b1','b2');
update perfis set cpf_hash = 'ficticio-' || nome, cpf_mascara = '***', cpf_status = 'ok', papel = 'professor' where id in (t.i('b1'), t.i('b2'));
insert into com_perfis (id, nome) values (t.i('b1'), 'Autora Teste');
insert into com_posts (autor_id, tipo, titulo, anexo) values (t.i('b1'), 'material', 'Plano de frações', '{"tipo":"semanal","componente":"Matemática","ano":6,"conteudos":"Frações equivalentes"}');
insert into t.id select 'bm', id from com_posts where autor_id = t.i('b1');
set role authenticated;
select t.sou('b2') \g /dev/null
select t.ok('biblioteca: lê sem entrar na Rede, com filtros', jsonb_array_length(com_biblioteca('equivalentes', 'Matemática', 6, 'semanal')->'itens') = 1 and jsonb_array_length(com_biblioteca(null, 'Arte')->'itens') = 0);
select t.ok('biblioteca: material completo', com_material(t.i('bm'))->'anexo'->>'conteudos' = 'Frações equivalentes');
select t.ok('biblioteca: foto de quem compartilhou é visível', com_foto_publica(t.i('b1')::text || '/foto') and not com_foto_publica(t.i('b2')::text || '/foto'));
select t.sou('cx') \g /dev/null
select t.recusa('biblioteca: conta não liberada não lê', 'select com_biblioteca()', 'liberada');
reset role;
select t.ok('biblioteca: série do Médio não vira ano', com_nivel('1ª série', 'Matutino') = 10 and com_nivel('2ª série', 'Noturno') = 14 and com_nivel('6º ano', 'Matutino') = 6);
reset role;


-- 0355: Feira da Cidade
reset role; set role authenticated;
select t.sou('profA') \g /dev/null
select t.aceita('feira: professor abre sessão', $$insert into feira_sessoes(id, turma_id, codigo, ano, tri) values (t.i('exq') , t.i('t6'), 'fei123', 6, 1)$$);
reset role; set role anon;
select t.recusa('feira: visitante não lê participantes', $$select * from feira_participantes$$, 'permission');
select t.recusa('feira: nome fora da turma', $$select feira_entrar_codigo('fei123', 'Z9Z-ZZZZ', 'ap1')$$, 'Código não encontrado');
reset role;
select set_config('t.cod', codigo_acesso, false) from alunos where nome ilike 'Jos%Concei%' and turma_id = t.i('t6') limit 1 \g /dev/null
set role anon;
select t.ok('feira: entra pelo código', feira_entrar_codigo('FEI123', current_setting('t.cod'), 'ap1')->>'aluno' = 'José');
select t.ok('feira: outro aparelho não usa o mesmo código', feira_entrar_codigo('fei123', current_setting('t.cod'), 'ap2')->>'erro' like '%outro aparelho%');
reset role;
insert into t.id select 'fsai', token from feira_participantes where sessao_id = t.i('exq') and aparelho = 'ap1';
set role anon;
select t.aceita('feira: sair libera o código', $$select sair_atividade('feira', t.i('fsai'))$$);
select t.ok('feira: depois de sair, entra em outro aparelho', feira_entrar_codigo('fei123', current_setting('t.cod'), 'ap2')->>'token' is not null);
reset role; update feira_participantes set visto_em = now() - interval '11 minutes' where sessao_id = t.i('exq'); set role anon;
select t.ok('feira: parado há 10 minutos, troca de aparelho com novo acesso', feira_entrar_codigo('fei123', current_setting('t.cod'), 'ap1')->>'token' <> t.i('fsai')::text);
reset role; alter table alunos disable trigger trava_ano;
update alunos set nascimento = '2014-03-07' where codigo_acesso = current_setting('t.cod'); alter table alunos enable trigger trava_ano; set role anon;
select t.ok('verificação: pede as perguntas sem a resposta', (select j -> 'perguntas' is not null and j ->> 'token' is null and (j -> 'perguntas')::text not like '%certa%' and json_array_length(j -> 'perguntas') = 2 from (select feira_entrar_codigo('fei123', current_setting('t.cod'), 'ap1') j) x));
select t.ok('verificação: erro não entra', feira_entrar_codigo('fei123', current_setting('t.cod'), 'ap1', array['Março','1'])->>'token' is null);
select t.ok('verificação: resposta certa entra', feira_entrar_codigo('fei123', current_setting('t.cod'), 'ap1', array['Março','7'])->>'token' is not null);
select feira_entrar_codigo('fei123', current_setting('t.cod'), 'ap1', array['x','x']) from generate_series(1, 3) \g /dev/null
select t.ok('verificação: trava após 3 erros', feira_entrar_codigo('fei123', current_setting('t.cod'), 'ap1', array['Março','7'])->>'erro' like 'Muitas%');
reset role; alter table alunos disable trigger trava_ano; set role authenticated;
select t.sou('profB') \g /dev/null
select t.ok('ficha: professor sem cadastro não vê filiação', dados_aluno((select aluno_id from feira_participantes limit 1)) is null);
select t.recusa('ficha: tabela de filiação fechada', 'select * from alunos_familia', 'permission');
reset role; select set_config('t.al', id::text, false) from alunos where turma_id = t.i('t6') and nome ilike 'Jos%Concei%' limit 1 \g /dev/null
set role authenticated; select t.sou('profA') \g /dev/null
select t.aceita('turma: professor gera os códigos', $$select novos_codigos_turma(t.i('t6'))$$);
reset role; alter table alunos enable trigger trava_ano;
select t.ok('código no formato da prova', (select codigo_acesso ~ '^[A-Z][0-9]+[A-Z]-[A-Z2-9]{2}$' from alunos where id = current_setting('t.al')::uuid));
select set_config('t.cod', codigo_acesso, false) from alunos where id = current_setting('t.al')::uuid \g /dev/null
reset role;
insert into t.id select 'ftk', token from feira_participantes where sessao_id = t.i('exq');
set role anon;
select t.ok('feira: grava', feira_salvar(t.i('ftk'), '10--------')->>'feitas' = '10--------');
select t.ok('feira: não refaz missão', feira_salvar(t.i('ftk'), '011-------')->>'feitas' = '101-------');
select t.ok('retomada: só depois da atividade completa', feira_salvar(t.i('ftk'), '----------', '-1--------')->>'retomada' = '----------');
select t.ok('retomada: só do que errou', feira_salvar(t.i('ftk'), '1011111111', '11--------')->>'retomada' = '-1--------');
select t.ok('retomada: vale a primeira resposta', feira_salvar(t.i('ftk'), '----------', '-0--------')->>'retomada' = '-1--------');
reset role; set role authenticated;
select t.sou('profA') \g /dev/null
select t.ok('feira: professor vê o resultado', t.conta($$feira_participantes where feitas = '1011111111' and retomada = '-1--------'$$) = 1);
select t.recusa('feira: código do aluno não é lido', 'select token from feira_participantes', 'permission');
select t.recusa('feira: ninguém apaga sessão', $$delete from feira_sessoes$$, 'permission');
select t.sou('profB') \g /dev/null
-- 0357: Redação do Jornal (mesmas tabelas da Feira, coluna jogo)
select t.sou('profA') \g /dev/null
select t.aceita('jornal: professor abre sessão', $$insert into feira_sessoes(turma_id, codigo, ano, tri, jogo) values (t.i('t6'), 'jor123', 6, 1, 'jornal')$$);
reset role; set role anon;
select t.ok('jornal: aluno entra pelo código', feira_entrar_codigo('jor123', current_setting('t.cod'), 'ap1', array['Março','7'])->>'jogo' = 'jornal');
-- 0359: Máquina do Tempo
reset role;
select t.sou('profA') \g /dev/null
select t.aceita('máquina: professor abre sessão', $$insert into feira_sessoes(turma_id, codigo, ano, tri, jogo) values (t.i('t6'), 'maq123', 6, 1, 'maquina')$$);
reset role; set role anon;
select t.ok('máquina: aluno entra pelo código', feira_entrar_codigo('maq123', current_setting('t.cod'), 'ap1', array['Março','7'])->>'jogo' = 'maquina');
reset role;
select t.sou('profA') \g /dev/null
select t.aceita('laboratório: professor abre sessão', $$insert into feira_sessoes(turma_id, codigo, ano, tri, jogo) values (t.i('t6'), 'lab123', 6, 1, 'laboratorio')$$);
reset role; set role anon;
select t.ok('laboratório: aluno entra pelo código', feira_entrar_codigo('lab123', current_setting('t.cod'), 'ap1', array['Março','7'])->>'jogo' = 'laboratorio');
reset role;
reset role;
-- ===== Agendamento de espaços (0370) =====
reset role;
insert into t.id(k) values ('tagd');
insert into turmas(id, escola_id, ano_letivo, nome, serie, turno, pedagogo_id) values (t.i('tagd'), t.i('marinalva'), 2030, '8º AG', '8º ano', 'Matutino', t.i('ped'));
insert into vinculos(professor_id, turma_id, componente_id) values (t.i('profA'), t.i('tagd'), t.i('MA')), (t.i('profA2'), t.i('tagd'), t.i('LP'));
set role authenticated;
select t.sou('profA') \g /dev/null
select t.aceita('agendamento: professor solicita', $$select solicitar_agendamento(t.i('tagd'), 'biblioteca', hoje_br() + 3, 'Roda de leitura', '08:00', '09:00')$$);
select t.sou('profA2') \g /dev/null
select t.recusa('agendamento: só um por dia no mesmo espaço', $$select solicitar_agendamento(t.i('tagd'), 'biblioteca', hoje_br() + 3, 'Outra')$$, 'já está reservado');
select t.aceita('agendamento: outro espaço no mesmo dia', $$select solicitar_agendamento(t.i('tagd'), 'auditorio', hoje_br() + 3, 'Ensaio')$$);
select t.recusa('agendamento: professor não aprova', $$select decidir_agendamento((select id from agendamentos where espaco = 'biblioteca'), true)$$, 'Pedagogo Supervisor');
select t.recusa('agendamento: não grava direto na tabela', $$update agendamentos set situacao = 'aprovado'$$, 'permission denied');
select t.sou('profB') \g /dev/null
select t.ok('agendamento: outra escola não vê', t.conta('agendamentos') = 0);
select t.recusa('agendamento: turma que não leciona', $$select solicitar_agendamento(t.i('tagd'), 'ciencias', hoje_br() + 3, 'x')$$, 'em que você leciona');
select t.sou('profA2') \g /dev/null
select t.ok('agendamento: professor vê só os seus', t.conta('agendamentos') = 1);
select t.ok('agendamento: o dos outros aparece só como ocupado', (select count(*) = 1 and bool_and(professor_nome is null and atividade is null and id is null) from agenda_espacos(t.i('marinalva'), hoje_br(), hoje_br() + 7) where situacao = 'ocupado'));
select t.sou('profB') \g /dev/null
select t.sou('solto') \g /dev/null
select t.ok('agendamento: quem não é da escola não vê nem a ocupação', t.conta($$agenda_espacos(t.i('marinalva'), hoje_br(), hoje_br() + 7)$$) = 0);
select t.sou('ped') \g /dev/null
select t.ok('agendamento: pedagogo vê todos', t.conta($$agenda_espacos(t.i('marinalva'), hoje_br(), hoje_br() + 7) where professor_nome is not null$$) = 2);
select t.aceita('agendamento: supervisor aprova', $$select decidir_agendamento((select id from agendamentos where espaco = 'biblioteca'), true)$$);
select t.ok('agendamento: vai para o planner do pedagogo', t.conta('compromissos where agendamento_id is not null') = 1);
select t.aceita('agendamento: supervisor recusa', $$select decidir_agendamento((select id from agendamentos where espaco = 'auditorio'), false, 'Reunião')$$);
select t.sou('profA') \g /dev/null
select t.ok('agendamento: vai para o planner do professor', t.conta('compromissos where agendamento_id is not null') = 1);
select t.aceita('agendamento: recusado libera a data', $$select solicitar_agendamento(t.i('tagd'), 'auditorio', hoje_br() + 3, 'Ensaio 2')$$);
select t.aceita('agendamento: professor cancela', $$select cancelar_agendamento((select id from agendamentos where espaco = 'biblioteca'))$$);
select t.ok('agendamento: cancelado no planner e no histórico', t.conta($$compromissos where agendamento_id is not null and situacao = 'cancelado'$$) = 1 and t.conta($$agendamentos where situacao = 'cancelado'$$) = 1);
-- Atividades de substituição (0371)
select t.sou('profA') \g /dev/null
select t.aceita('substituição: professor cria', $$insert into atividades_substituicao (escola_id, turma_id, componente_id, serie, ano_letivo, numero, professor_nome, titulo, atividade, status, enviado_em)
  select v.escola_id, v.id, l.componente_id, 6, 2026, 1, 'Prof A', 'Revisão', 'Questões', 'enviado', now() from turmas v join vinculos l on l.turma_id = v.id where v.id = t.i('tagd') and l.professor_id = auth.uid() limit 1$$);
select t.ok('substituição: autor vê', t.conta('atividades_substituicao') = 1);
select t.recusa('substituição: professor não se aprova', $$update atividades_substituicao set status = 'aprovado'$$, 'row-level security');
select t.recusa('substituição: professor não apaga', $$delete from atividades_substituicao$$, 'permission denied');
select t.recusa('substituição: professor não decide', $$select decidir_substituicao((select id from atividades_substituicao), true)$$, 'Pedagogo Supervisor');
select t.sou('profB') \g /dev/null
select t.ok('substituição: outra escola não vê', t.conta('atividades_substituicao') = 0);
select t.sou('ped') \g /dev/null
select t.ok('substituição: pedagogo vê a enviada', t.conta('atividades_substituicao') = 1);
select t.recusa('substituição: devolver exige observação', $$select decidir_substituicao((select id from atividades_substituicao), false)$$, 'ajustado');
select t.aceita('substituição: supervisor aprova', $$select decidir_substituicao((select id from atividades_substituicao), true)$$);
reset role;
select case when ok then '  ok   ' else '  ERRO ' end || nome || case when ok then '' else ' → ' || coalesce(detalhe, '') end from t.resultado order by ok desc, n;
select count(*) filter (where ok) || ' de ' || count(*) || ' testes passaram.' from t.resultado;
do $$ begin if exists (select 1 from t.resultado where not ok) then raise exception 'Há testes com erro.'; end if; end $$;

-- Relatórios das atividades: o professor precisa ler todas as colunas que a tela pede (falhou na Expedição, corrigido na 0361)
do $$ declare t text; c text; begin
  foreach t in array array['cidade_participantes', 'expedicao_participantes', 'feira_participantes'] loop
    foreach c in array array['aluno_id', 'aparelho', 'bloqueios', 'erros', 'sem_dados', 'entrou_em'] loop
      if not has_column_privilege('authenticated', ('public.' || t)::regclass, c, 'select') then raise exception 'sem leitura: %.%', t, c; end if;
    end loop;
  end loop;
end $$;
