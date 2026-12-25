-- DUCAI 0358 (pedidos do usuário, 25/12/2026): aparelhos comuns da escola e verificação depois do código.
-- Um aparelho atende vários alunos, um após o outro. O código só é recusado em outro aparelho enquanto está em uso:
-- "Sair / próximo aluno" libera na hora; sem sair, libera depois de 10 minutos sem atividade (e o aparelho antigo perde o acesso).
-- Depois do código, o aluno confirma com um toque em até duas perguntas do próprio cadastro. A resposta certa não sai do
-- servidor; 3 erros travam a entrada até o professor liberar. Sem dado cadastrado, entra e o professor é avisado.

-- Ficha do aluno (pedido do usuário, 25/12/2026): nome completo da mãe e do pai e data de nascimento obrigatórios
-- ("Não consta na certidão" quando for o caso). Quem já está cadastrado sem isso só é sinalizado. Sem acesso direto:
-- professor de disciplina não vê; direção, secretaria, pedagogo, coordenação e o dono da turma própria, sim.
create table if not exists public.alunos_familia (
  aluno_id uuid primary key references public.alunos(id) on delete cascade,
  nome_mae text, nome_pai text, atualizado_em timestamptz not null default now());
alter table public.alunos_familia enable row level security;
revoke all on public.alunos_familia from anon, authenticated;

create or replace function public.pode_cadastro(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select coalesce(dona_da_turma(t.id), false) or (t.dono_id is null and (coalesce(eh_admin(), false)
    or coalesce(eh_pedagogo_da(t.escola_id), false) or coalesce(cuida_escola(t.escola_id), false) or coalesce(coordena_turma(t.id), false)))
    from turmas t where t.id = p_turma), false)
$$;
create or replace function public.dados_aluno(p_aluno uuid) returns json language sql stable security definer set search_path = public as $$
  select json_build_object('nascimento', coalesce(a.nascimento, e.data_nascimento),
    'mae', coalesce(f.nome_mae, e.filiacao_1), 'pai', coalesce(f.nome_pai, e.filiacao_2))
  from alunos a left join estudantes e on e.id = a.estudante_id left join alunos_familia f on f.aluno_id = a.id
  where a.id = p_aluno and pode_cadastro(a.turma_id)
$$;
create or replace function public.salvar_dados_aluno(p_aluno uuid, p_nascimento date, p_mae text, p_pai text) returns void language plpgsql security definer set search_path = public as $$
declare mae text := btrim(regexp_replace(coalesce(p_mae, ''), '\s+', ' ', 'g')); pai text := btrim(regexp_replace(coalesce(p_pai, ''), '\s+', ' ', 'g'));
begin
  if not exists (select 1 from alunos where id = p_aluno and pode_cadastro(turma_id)) then raise exception 'Aluno não encontrado.'; end if;
  if p_nascimento is null or p_nascimento >= current_date or p_nascimento < date '1920-01-01' then raise exception 'Informe a data de nascimento.'; end if;
  if mae not like '% %' or pai not like '% %' then raise exception 'Informe o nome completo da mãe e do pai, ou marque "Não consta na certidão".'; end if;
  update alunos set nascimento = p_nascimento where id = p_aluno and nascimento is distinct from p_nascimento;
  insert into alunos_familia (aluno_id, nome_mae, nome_pai) values (p_aluno, mae, pai)
    on conflict (aluno_id) do update set nome_mae = excluded.nome_mae, nome_pai = excluded.nome_pai, atualizado_em = now();
end $$;
-- Quem da turma está com a ficha incompleta (só os ids)
create or replace function public.faltam_dados(p_turma uuid) returns setof uuid language sql stable security definer set search_path = public as $$
  select a.id from alunos a left join estudantes e on e.id = a.estudante_id left join alunos_familia f on f.aluno_id = a.id
  where a.turma_id = p_turma and a.ativo and pode_cadastro(p_turma) and (coalesce(a.nascimento, e.data_nascimento) is null
    or coalesce(btrim(coalesce(f.nome_mae, e.filiacao_1)), '') = '' or coalesce(btrim(coalesce(f.nome_pai, e.filiacao_2)), '') = '')
$$;
revoke execute on function public.pode_cadastro(uuid), public.dados_aluno(uuid), public.salvar_dados_aluno(uuid, date, text, text), public.faltam_dados(uuid) from public, anon, authenticated;
grant execute on function public.dados_aluno(uuid), public.salvar_dados_aluno(uuid, date, text, text), public.faltam_dados(uuid) to authenticated;

-- Código das atividades no mesmo formato da prova (M12S-K7), a pedido do usuário; a verificação protege contra o colega.
create or replace function public.gerar_codigo_acesso() returns trigger language plpgsql security definer set search_path = public as $$
declare partes text[]; base text; novo text;
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- sem 0, O, 1 e I, que se confundem no papel
begin
  if tg_op = 'UPDATE' and old.codigo_acesso is not null and coalesce(current_setting('ducai.novo_codigo', true), '') <> '1' then new.codigo_acesso := old.codigo_acesso; return new; end if; -- não muda
  partes := regexp_split_to_array(btrim(regexp_replace(
    translate(upper(new.nome), 'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ', 'AAAAAAAAAAEEEEEEEEIIIIIIIIOOOOOOOOOOUUUUUUUUCCNN'),
    '[^A-Z ]', '', 'g')), '\s+');
  base := coalesce(nullif(left(partes[1], 1), ''), 'X') || coalesce(new.numero, 0)::text
       || coalesce(nullif(left(partes[array_length(partes, 1)], 1), ''), 'X');
  for i in 1 .. 200 loop
    select base || '-' || string_agg(substr(letras, 1 + floor(random() * 32)::int, 1), '') into novo from generate_series(1, 2);
    if not exists (select 1 from alunos where codigo_acesso = novo) then new.codigo_acesso := novo; return new; end if;
  end loop;
  new.codigo_acesso := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  return new;
end $$;
create or replace function public.novos_codigos_turma(p_turma uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not cuida_da_turma(p_turma) then raise exception 'Turma não encontrada.'; end if;
  perform set_config('ducai.novo_codigo', '1', true);
  update alunos set codigo_acesso = null where turma_id = p_turma and ativo;
  perform set_config('ducai.novo_codigo', '', true);
end $$;
revoke execute on function public.novos_codigos_turma(uuid) from public, anon, authenticated;
grant execute on function public.novos_codigos_turma(uuid) to authenticated;
alter table public.alunos disable trigger user;
alter table public.alunos enable trigger zz_codigo_acesso;
select set_config('ducai.novo_codigo', '1', true);
update public.alunos set codigo_acesso = null;
select set_config('ducai.novo_codigo', '', true);
alter table public.alunos enable trigger user;

-- Alternativas fixas por aluno (não mudam a cada tentativa). Os nomes falsos são de uma lista comum, nunca de colegas.
create or replace function public.alternativas(p_semente text, p_certa text, p_outras text[]) returns jsonb language sql immutable set search_path = public as $$
  select jsonb_agg(o order by md5(p_semente || 'o' || o)) from (
    select p_certa as o union all
    (select x from unnest(p_outras) x where lower(x) <> lower(p_certa) order by md5(p_semente || x) limit 5)) s
$$;
create or replace function public.aluno_perguntas(p_aluno uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare nasc date; pai text; r jsonb := '[]';
  meses constant text[] := array['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
  nomes constant text[] := array['Maria','Ana','Francisca','Adriana','Juliana','Márcia','Fernanda','Patrícia','Aline','Sandra','José','João','Antônio','Francisco','Carlos','Paulo','Pedro','Lucas','Marcos','Rafael'];
begin
  select coalesce(a.nascimento, e.data_nascimento), initcap(lower(split_part(btrim(coalesce(
      nullif(nullif(btrim(coalesce(f.nome_mae, e.filiacao_1)), ''), 'Não consta na certidão'),
      nullif(btrim(coalesce(f.nome_pai, e.filiacao_2)), 'Não consta na certidão'), '')), ' ', 1)))
    into nasc, pai from alunos a left join estudantes e on e.id = a.estudante_id left join alunos_familia f on f.aluno_id = a.id where a.id = p_aluno;
  if nasc is not null then
    r := r || jsonb_build_object('q', 'Em que mês você nasceu?', 'certa', meses[extract(month from nasc)::int],
      'opcoes', alternativas(p_aluno || 'm', meses[extract(month from nasc)::int], meses));
  end if;
  if coalesce(pai, '') <> '' then
    r := r || jsonb_build_object('q', 'Qual é o primeiro nome da sua mãe ou do seu pai?', 'certa', pai, 'opcoes', alternativas(p_aluno || 'p', pai, nomes));
  elsif nasc is not null then
    r := r || jsonb_build_object('q', 'Em que dia do mês você nasceu?', 'certa', extract(day from nasc)::int::text,
      'opcoes', alternativas(p_aluno || 'd', extract(day from nasc)::int::text, array(select g::text from generate_series(1, 31) g)));
  end if;
  return r;
end $$;
revoke execute on function public.alternativas(text, text, text[]), public.aluno_perguntas(uuid) from public, anon, authenticated;

alter table public.cidade_participantes add column if not exists erros int not null default 0, add column if not exists sem_dados boolean not null default false;
drop function if exists public.cidade_entrar_codigo(text, text, text);
create or replace function public.cidade_entrar_codigo(p_codigo text, p_aluno text, p_aparelho text, p_respostas text[] default null) returns json language plpgsql security definer set search_path = public as $$
declare s cidade_sessoes; a uuid; p cidade_participantes; ap text := nullif(left(btrim(p_aparelho), 40), ''); perg jsonb; visivel jsonb; certo boolean;
begin
  select * into s from cidade_sessoes where codigo = lower(btrim(p_codigo));
  if s.id is null or s.situacao = 'encerrada' or s.expira_em < now() then raise exception 'Esta sessão não está aberta. Fale com o professor.'; end if;
  a := aluno_por_codigo(s.turma_id, p_aluno);
  if a is null or ap is null then raise exception 'Código não encontrado nesta turma. Confira ou peça ao professor.'; end if;
  insert into cidade_participantes (sessao_id, aluno_id) values (s.id, a) on conflict (sessao_id, aluno_id) do nothing;
  select * into p from cidade_participantes where sessao_id = s.id and aluno_id = a for update;
  if p.aparelho is not null and p.aparelho <> ap and p.visto_em > now() - interval '10 minutes' then
    update cidade_participantes set bloqueios = bloqueios + 1 where id = p.id; -- devolve o erro sem desfazer a contagem
    return json_build_object('erro', 'Este código já está em uso em outro aparelho. Chame o professor.');
  end if;
  perg := aluno_perguntas(a);
  if jsonb_array_length(perg) > 0 then
    if p.erros >= 3 then return json_build_object('erro', 'Muitas tentativas. Chame o professor.'); end if;
    select jsonb_agg(x - 'certa' order by i), bool_and(coalesce(p_respostas[i] = x ->> 'certa', false)) into visivel, certo
      from jsonb_array_elements(perg) with ordinality as q(x, i);
    if p_respostas is null then return json_build_object('perguntas', visivel); end if;
    if not certo then
      update cidade_participantes set erros = erros + 1 where id = p.id;
      if p.erros >= 2 then return json_build_object('erro', 'Muitas tentativas. Chame o professor.'); end if;
      return json_build_object('erro', 'Não confere. Tente de novo.', 'perguntas', visivel);
    end if;
  end if;
  update cidade_participantes set token = case when aparelho <> ap then gen_random_uuid() else token end, aparelho = ap, erros = 0,
    sem_dados = jsonb_array_length(perg) < 2, entrou_em = coalesce(entrou_em, now()), visto_em = now()
    where id = p.id returning token into p.token;
  return cidade_estado(p.token);
end $$;
revoke execute on function public.cidade_entrar_codigo(text, text, text, text[]) from public, anon, authenticated;
grant execute on function public.cidade_entrar_codigo(text, text, text, text[]) to anon, authenticated;

alter table public.expedicao_participantes add column if not exists erros int not null default 0, add column if not exists sem_dados boolean not null default false;
drop function if exists public.expedicao_entrar_codigo(text, text, text);
create or replace function public.expedicao_entrar_codigo(p_codigo text, p_aluno text, p_aparelho text, p_respostas text[] default null) returns json language plpgsql security definer set search_path = public as $$
declare s expedicao_sessoes; a uuid; p expedicao_participantes; ap text := nullif(left(btrim(p_aparelho), 40), ''); perg jsonb; visivel jsonb; certo boolean;
begin
  select * into s from expedicao_sessoes where codigo = lower(btrim(p_codigo));
  if s.id is null or s.situacao = 'encerrada' or s.expira_em < now() then raise exception 'Esta sessão não está aberta. Fale com o professor.'; end if;
  a := aluno_por_codigo(s.turma_id, p_aluno);
  if a is null or ap is null then raise exception 'Código não encontrado nesta turma. Confira ou peça ao professor.'; end if;
  insert into expedicao_participantes (sessao_id, aluno_id) values (s.id, a) on conflict (sessao_id, aluno_id) do nothing;
  select * into p from expedicao_participantes where sessao_id = s.id and aluno_id = a for update;
  if p.aparelho is not null and p.aparelho <> ap and p.visto_em > now() - interval '10 minutes' then
    update expedicao_participantes set bloqueios = bloqueios + 1 where id = p.id; -- devolve o erro sem desfazer a contagem
    return json_build_object('erro', 'Este código já está em uso em outro aparelho. Chame o professor.');
  end if;
  perg := aluno_perguntas(a);
  if jsonb_array_length(perg) > 0 then
    if p.erros >= 3 then return json_build_object('erro', 'Muitas tentativas. Chame o professor.'); end if;
    select jsonb_agg(x - 'certa' order by i), bool_and(coalesce(p_respostas[i] = x ->> 'certa', false)) into visivel, certo
      from jsonb_array_elements(perg) with ordinality as q(x, i);
    if p_respostas is null then return json_build_object('perguntas', visivel); end if;
    if not certo then
      update expedicao_participantes set erros = erros + 1 where id = p.id;
      if p.erros >= 2 then return json_build_object('erro', 'Muitas tentativas. Chame o professor.'); end if;
      return json_build_object('erro', 'Não confere. Tente de novo.', 'perguntas', visivel);
    end if;
  end if;
  update expedicao_participantes set token = case when aparelho <> ap then gen_random_uuid() else token end, aparelho = ap, erros = 0,
    sem_dados = jsonb_array_length(perg) < 2, entrou_em = coalesce(entrou_em, now()), visto_em = now()
    where id = p.id returning token into p.token;
  return expedicao_estado(p.token);
end $$;
revoke execute on function public.expedicao_entrar_codigo(text, text, text, text[]) from public, anon, authenticated;
grant execute on function public.expedicao_entrar_codigo(text, text, text, text[]) to anon, authenticated;

alter table public.feira_participantes add column if not exists erros int not null default 0, add column if not exists sem_dados boolean not null default false;
drop function if exists public.feira_entrar_codigo(text, text, text);
create or replace function public.feira_entrar_codigo(p_codigo text, p_aluno text, p_aparelho text, p_respostas text[] default null) returns json language plpgsql security definer set search_path = public as $$
declare s feira_sessoes; a uuid; p feira_participantes; ap text := nullif(left(btrim(p_aparelho), 40), ''); perg jsonb; visivel jsonb; certo boolean;
begin
  select * into s from feira_sessoes where codigo = lower(btrim(p_codigo));
  if s.id is null or s.situacao = 'encerrada' or s.expira_em < now() then raise exception 'Esta sessão não está aberta. Fale com o professor.'; end if;
  a := aluno_por_codigo(s.turma_id, p_aluno);
  if a is null or ap is null then raise exception 'Código não encontrado nesta turma. Confira ou peça ao professor.'; end if;
  insert into feira_participantes (sessao_id, aluno_id) values (s.id, a) on conflict (sessao_id, aluno_id) do nothing;
  select * into p from feira_participantes where sessao_id = s.id and aluno_id = a for update;
  if p.aparelho is not null and p.aparelho <> ap and p.visto_em > now() - interval '10 minutes' then
    update feira_participantes set bloqueios = bloqueios + 1 where id = p.id; -- devolve o erro sem desfazer a contagem
    return json_build_object('erro', 'Este código já está em uso em outro aparelho. Chame o professor.');
  end if;
  perg := aluno_perguntas(a);
  if jsonb_array_length(perg) > 0 then
    if p.erros >= 3 then return json_build_object('erro', 'Muitas tentativas. Chame o professor.'); end if;
    select jsonb_agg(x - 'certa' order by i), bool_and(coalesce(p_respostas[i] = x ->> 'certa', false)) into visivel, certo
      from jsonb_array_elements(perg) with ordinality as q(x, i);
    if p_respostas is null then return json_build_object('perguntas', visivel); end if;
    if not certo then
      update feira_participantes set erros = erros + 1 where id = p.id;
      if p.erros >= 2 then return json_build_object('erro', 'Muitas tentativas. Chame o professor.'); end if;
      return json_build_object('erro', 'Não confere. Tente de novo.', 'perguntas', visivel);
    end if;
  end if;
  update feira_participantes set token = case when aparelho <> ap then gen_random_uuid() else token end, aparelho = ap, erros = 0,
    sem_dados = jsonb_array_length(perg) < 2, entrou_em = coalesce(entrou_em, now()), visto_em = now()
    where id = p.id returning token into p.token;
  return feira_estado(p.token);
end $$;
revoke execute on function public.feira_entrar_codigo(text, text, text, text[]) from public, anon, authenticated;
grant execute on function public.feira_entrar_codigo(text, text, text, text[]) to anon, authenticated;

grant select (erros, sem_dados) on public.feira_participantes to authenticated;
create or replace function public.liberar_aparelho(p_tipo text, p_sessao uuid, p_aluno uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_tipo = 'cidade' and exists (select 1 from cidade_sessoes s where s.id = p_sessao and (s.autor_id = auth.uid() or cuida_da_turma(s.turma_id))) then
    update cidade_participantes set aparelho = null, bloqueios = 0, erros = 0 where sessao_id = p_sessao and aluno_id = p_aluno;
  elsif p_tipo = 'expedicao' and exists (select 1 from expedicao_sessoes s where s.id = p_sessao and expedicao_pode(s.turma_id, s.autor_id)) then
    update expedicao_participantes set aparelho = null, bloqueios = 0, erros = 0 where sessao_id = p_sessao and aluno_id = p_aluno;
  elsif p_tipo = 'feira' and exists (select 1 from feira_sessoes s where s.id = p_sessao and feira_pode_jogo(s.turma_id, s.autor_id, s.jogo)) then
    update feira_participantes set aparelho = null, bloqueios = 0, erros = 0 where sessao_id = p_sessao and aluno_id = p_aluno;
  else raise exception 'Sessão não encontrada.'; end if;
end $$;
create or replace function public.sair_atividade(p_tipo text, p_token uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_tipo = 'cidade' then update cidade_participantes set aparelho = null where token = p_token;
  elsif p_tipo = 'expedicao' then update expedicao_participantes set aparelho = null where token = p_token;
  elsif p_tipo = 'feira' then update feira_participantes set aparelho = null where token = p_token;
  end if;
end $$;
revoke execute on function public.sair_atividade(text, uuid) from public, anon, authenticated;
grant execute on function public.sair_atividade(text, uuid) to anon, authenticated;
