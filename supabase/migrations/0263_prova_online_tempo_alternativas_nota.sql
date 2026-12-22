-- DUCAI 0263 (pedido do usuário, 22/12/2026): habilidade e descritor na prova online, tempo de resposta e alternativas em ordem própria por aluno.
-- A ordem das alternativas só vale para alunos vinculados daqui em diante (provas já geradas ou impressas não mudam).
-- respostas continua guardando o índice da alternativa na questão do banco; a tradução é feita na entrada.
alter table public.provas_alunos add column if not exists alt_ordem jsonb;
alter table public.provas_alunos add column if not exists online_aberto_em timestamptz;
alter table public.provas_alunos add column if not exists tempo_total int;
alter table public.provas_alunos add column if not exists tempo_entre numeric(8, 1);

-- Sorteio por questão de múltipla escolha. Ficam na ordem original: itens importados (a imagem pode trazer as alternativas)
-- e questões cujas alternativas dependem da posição ("todas as anteriores", "A e B" etc.).
create or replace function public.sortear_alternativas(p_questoes uuid[]) returns jsonb language sql volatile security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(q.id, (select jsonb_agg(i order by random()) from generate_series(0, array_length(q.alternativas, 1) - 1) i)), '{}'::jsonb)
    from questoes q
   where q.id = any(p_questoes) and q.formato = 'objetiva' and coalesce(q.imagem, '') !~ '^/itens/'
     and not exists (select 1 from unnest(q.alternativas) a where
       a ~* '(anterior|acima|abaixo|nenhuma d|todas as|todos os|n\.\s?d\.\s?a|alternativa|op[cç](ão|ões))'
       or a ~* '^\s*((as|os)\s+)?((letras?|itens|item)\s+)?[a-e]\s*(,|\se\s|\sou\s)\s*[a-e]\M'
       or a ~* '^\s*\(?[a-e]\)?\.?\s*$')
$$;
revoke execute on function public.sortear_alternativas(uuid[]) from public, anon, authenticated;

-- Posição na tela ou no papel -> índice da alternativa no banco
create or replace function public.mapa_alternativas(p_alt jsonb, p_questao uuid, p_n int) returns int[] language sql immutable set search_path = public as $$
  select case when jsonb_array_length(p_alt -> p_questao::text) = p_n
    then array(select v::int from jsonb_array_elements_text(p_alt -> p_questao::text) with ordinality e(v, o) order by o)
    else array(select generate_series(0, p_n - 1)) end
$$;
revoke execute on function public.mapa_alternativas(jsonb, uuid, int) from public, anon, authenticated;

create or replace function public.alternativas_do_aluno() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.alt_ordem := sortear_alternativas((select questoes from provas where id = new.prova_id));
  return new;
end $$;
revoke execute on function public.alternativas_do_aluno() from public, anon, authenticated;
drop trigger if exists alternativas_do_aluno on public.provas_alunos;
create trigger alternativas_do_aluno before insert on public.provas_alunos for each row execute function public.alternativas_do_aluno();

create or replace function public.reordenar_prova_turma() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.turma_id is null or new.questoes is not distinct from old.questoes then return new; end if;
  if exists (select 1 from provas_alunos where prova_id = new.id and corrigido_em is not null) then
    raise exception 'Esta prova já tem alunos corrigidos: não é possível trocar as questões.';
  end if;
  update provas_alunos pa set ordem = (select array_agg(i order by random()) from generate_series(1, coalesce(array_length(new.questoes, 1), 0)) i),
         alt_ordem = sortear_alternativas(new.questoes), online_aberto_em = null
   where pa.prova_id = new.id;
  return new;
end $$;

-- Respostas como marcadas na prova do aluno -> índices do banco
create or replace function public.respostas_do_banco(p_questoes uuid[], p_ordem int[], p_alt jsonb, p_respostas int[]) returns int[]
language sql stable security definer set search_path = public as $$
  select array_agg((mapa_alternativas(p_alt, q.id, array_length(q.alternativas, 1)))[p_respostas[o.n] + 1] order by o.n)
    from unnest(p_ordem) with ordinality o(i, n) left join questoes q on q.id = p_questoes[o.i]
$$;
revoke execute on function public.respostas_do_banco(uuid[], int[], jsonb, int[]) from public, anon, authenticated;

create or replace function public.corrigir_prova(p_id uuid, p_respostas int[]) returns numeric language plpgsql security definer set search_path = public as $$
declare pa provas_alunos; p provas; r int[]; n numeric;
begin
  select * into pa from provas_alunos where id = p_id; select * into p from provas where id = pa.prova_id;
  if p.id is null or not pode_prova_turma(p.turma_id, p.componente_id) then raise exception 'Sem acesso.'; end if;
  r := respostas_do_banco(p.questoes, pa.ordem, pa.alt_ordem, p_respostas);
  n := pontos_da_prova(p.questoes, pa.ordem, r);
  update provas_alunos set respostas = r, acertos = n, corrigido_em = now(), corrigido_por = auth.uid() where id = p_id;
  return n;
end $$;

create or replace function public.prova_online_abrir(p_codigo text) returns json language plpgsql security definer set search_path = public as $$
declare pa provas_alunos; p provas;
begin
  select * into pa from provas_alunos where codigo = upper(trim(p_codigo));
  if pa.id is null then raise exception 'Código não encontrado. Confira com o professor.'; end if;
  select * into p from provas where id = pa.prova_id;
  if not p.online_aberta then raise exception 'Esta prova não está liberada para resposta online agora.'; end if;
  if pa.online_enviado_em is not null or pa.corrigido_em is not null then raise exception 'Esta prova já foi enviada.'; end if;
  -- O tempo conta da primeira abertura: recarregar a página não zera
  update provas_alunos set online_aberto_em = now() where id = pa.id and online_aberto_em is null;
  return json_build_object(
    'aluno', (select split_part(nome, ' ', 1) from alunos where id = pa.aluno_id),
    'titulo', p.titulo, 'componente', (select nome from componentes where id = p.componente_id), 'comp', (select codigo from componentes where id = p.componente_id),
    'turma', (select nome from turmas where id = p.turma_id),
    'questoes', (select json_agg(json_build_object('enunciado', q.enunciado, 'formato', q.formato, 'linhas', q.linhas,
                   'alternativas', case when q.formato = 'aberta' then '{}'::text[] else
                      array(select q.alternativas[m + 1] from unnest(mapa_alternativas(pa.alt_ordem, q.id, array_length(q.alternativas, 1))) with ordinality e(m, k) order by k) end,
                   'imagem', q.imagem, 'fonte', q.fonte, 'adaptada', q.adaptada, 'habilidade', q.habilidade, 'descritor', q.descritor, 'ano', q.ano,
                   'vale', round(case when p.pesos is null then p.valor / array_length(p.questoes, 1) else coalesce((p.pesos ->> q.id::text)::numeric, p.valor / array_length(p.questoes, 1)) end, 2)) order by o.n)
                 from unnest(pa.ordem) with ordinality o(i, n) join questoes q on q.id = p.questoes[o.i]));
end $$;

-- p_marcas: segundos, desde a abertura na tela, em que cada questão foi respondida pela primeira vez
drop function if exists public.prova_online_enviar(text, int[], text[]);
create or replace function public.prova_online_enviar(p_codigo text, p_respostas int[], p_textos text[] default null, p_marcas int[] default null) returns json language plpgsql security definer set search_path = public as $$
declare pa provas_alunos; p provas; r int[]; tx text[]; total int; entre numeric;
begin
  select * into pa from provas_alunos where codigo = upper(trim(p_codigo)) for update;
  if pa.id is null then raise exception 'Código não encontrado.'; end if;
  select * into p from provas where id = pa.prova_id;
  if not p.online_aberta then raise exception 'A prova foi encerrada pelo professor.'; end if;
  if pa.online_enviado_em is not null or pa.corrigido_em is not null then raise exception 'Esta prova já foi enviada.'; end if;
  r := respostas_do_banco(p.questoes, pa.ordem, pa.alt_ordem, p_respostas);
  select array_agg(case when q.formato = 'aberta' then null else r[o.n] end order by o.n),
         array_agg(case when q.formato = 'aberta' then left(p_textos[o.n], 4000) end order by o.n)
    into r, tx from unnest(pa.ordem) with ordinality o(i, n) left join questoes q on q.id = p.questoes[o.i];
  total := extract(epoch from now() - pa.online_aberto_em);
  select round((max(m) - min(m))::numeric / nullif(count(*) - 1, 0), 1) into entre from unnest(p_marcas) m where m between 0 and total + 5;
  update provas_alunos set respostas = r, textos = tx, acertos = pontos_da_prova(p.questoes, pa.ordem, r), corrigido_em = now(), online_enviado_em = now(),
         tempo_total = total, tempo_entre = entre where id = pa.id;
  return json_build_object('ok', true);
end $$;
revoke execute on function public.prova_online_enviar(text, int[], text[], int[]) from public;
grant execute on function public.prova_online_enviar(text, int[], text[], int[]) to anon, authenticated;

-- Valor de cada questão (provas.pesos: id da questão -> pontos; vazio = todas valem o mesmo) e nota do aluno
alter table public.provas add column if not exists pesos jsonb;
alter table public.provas_alunos add column if not exists nota numeric(8, 2);

create or replace function public.pesos_do_modelo() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.modelo_id is not null and new.pesos is null then new.pesos := (select pesos from provas where id = new.modelo_id); end if;
  return new;
end $$;
revoke execute on function public.pesos_do_modelo() from public, anon, authenticated;
drop trigger if exists pesos_do_modelo on public.provas;
create trigger pesos_do_modelo before insert on public.provas for each row execute function public.pesos_do_modelo();

create or replace function public.nota_do_aluno() returns trigger language plpgsql security definer set search_path = public as $$
declare p provas; n int; s numeric; t numeric;
begin
  new.nota := null;
  if new.acertos is null then return new; end if;
  select * into p from provas where id = new.prova_id;
  n := coalesce(array_length(p.questoes, 1), 0);
  if n = 0 then return new; end if;
  if p.pesos is null or new.respostas is null then new.nota := round(p.valor * new.acertos / n, 2); return new; end if;
  select sum(x.peso * case when r.v = q.correta then 1 when q.formato = 'aberta' and r.v = 1 then 0.5 else 0 end), sum(x.peso) into s, t
    from unnest(new.ordem) with ordinality o(i, k)
    join questoes q on q.id = p.questoes[o.i]
    cross join lateral (select coalesce((p.pesos ->> q.id::text)::numeric, p.valor / n) peso) x
    left join lateral (select new.respostas[o.k] v) r on true;
  new.nota := round(p.valor * coalesce(s, 0) / nullif(t, 0), 2);
  return new;
end $$;
revoke execute on function public.nota_do_aluno() from public, anon, authenticated;
drop trigger if exists nota_do_aluno on public.provas_alunos;
create trigger nota_do_aluno before insert or update of respostas, acertos, ordem on public.provas_alunos for each row execute function public.nota_do_aluno();

create or replace function public.recalcular_notas() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update provas_alunos set acertos = acertos where prova_id = new.id and acertos is not null;
  return null;
end $$;
revoke execute on function public.recalcular_notas() from public, anon, authenticated;
drop trigger if exists recalcular_notas on public.provas;
create trigger recalcular_notas after update of pesos, valor on public.provas for each row execute function public.recalcular_notas();
update public.provas_alunos set acertos = acertos where acertos is not null;

-- O Nota 10 passa a considerar o valor de cada questão
do $$
declare d text := pg_get_functiondef('public.nota10(uuid,int,int)'::regprocedure); velho text := 'pa.acertos::numeric / nullif(array_length(p.questoes, 1), 0) fracao';
begin
  if position(velho in d) = 0 then raise exception 'nota10 mudou: revisar a migration'; end if;
  execute replace(d, velho, 'coalesce(pa.nota / nullif(p.valor, 0), pa.acertos::numeric / nullif(array_length(p.questoes, 1), 0)) fracao');
end $$;
select 'ok' as resultado;
