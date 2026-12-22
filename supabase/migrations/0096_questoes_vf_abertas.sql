-- DUCAI 0096 (pedido do usuário, 22/12/2026): questões de verdadeiro ou falso e questões abertas. Aditiva.
-- 'vf': alternativas Verdadeiro/Falso, corrigida pela câmera como as objetivas.
-- 'aberta': o aluno escreve; o professor marca Certa (1), Parcial (0,5) ou Errada (0) na linha do cartão-resposta ou na tela.
alter table public.questoes add column if not exists formato text not null default 'objetiva';
alter table public.questoes add column if not exists linhas int not null default 5 check (linhas between 1 and 20);
alter table public.questoes drop constraint if exists questoes_formato;
alter table public.questoes add constraint questoes_formato check (
  formato = 'objetiva'
  or (formato = 'vf' and alternativas = array['Verdadeiro', 'Falso'] and correta in (0, 1))
  or (formato = 'aberta' and alternativas = array['Certa', 'Parcial', 'Errada'] and correta = 0));

alter table public.provas_alunos alter column acertos type numeric(4, 1);
alter table public.provas_alunos add column if not exists textos text[];

-- Pontos da prova de um aluno: 1 por acerto; na aberta, 0,5 quando o professor marcou "Parcial"
create or replace function public.pontos_da_prova(p_questoes uuid[], p_ordem int[], p_respostas int[]) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce(sum(case when r.v = q.correta then 1 when q.formato = 'aberta' and r.v = 1 then 0.5 else 0 end), 0)
    from unnest(p_ordem) with ordinality o(i, n)
    join questoes q on q.id = p_questoes[o.i]
    join lateral (select p_respostas[o.n] v) r on r.v is not null
$$;
revoke execute on function public.pontos_da_prova(uuid[], int[], int[]) from public, anon, authenticated;

drop function if exists public.corrigir_prova(uuid, int[]);
create function public.corrigir_prova(p_id uuid, p_respostas int[]) returns numeric language plpgsql security definer set search_path = public as $$
declare pa provas_alunos; p provas; n numeric;
begin
  select * into pa from provas_alunos where id = p_id; select * into p from provas where id = pa.prova_id;
  if p.id is null or not pode_prova_turma(p.turma_id, p.componente_id) then raise exception 'Sem acesso.'; end if;
  n := pontos_da_prova(p.questoes, pa.ordem, p_respostas);
  update provas_alunos set respostas = p_respostas, acertos = n, corrigido_em = now(), corrigido_por = auth.uid() where id = p_id;
  return n;
end $$;
revoke execute on function public.corrigir_prova(uuid, int[]) from public, anon;
grant execute on function public.corrigir_prova(uuid, int[]) to authenticated;

create or replace function public.corrigir_por_codigo(p_codigo text, p_respostas int[]) returns json language plpgsql security definer set search_path = public as $$
declare pa provas_alunos; n numeric;
begin
  select * into pa from provas_alunos where codigo = upper(p_codigo);
  if pa.id is null then raise exception 'Código não encontrado.'; end if;
  n := corrigir_prova(pa.id, p_respostas);
  return json_build_object('acertos', n, 'aluno', (select nome from alunos where id = pa.aluno_id), 'total', array_length(pa.ordem, 1));
end $$;

create or replace function public.prova_online_abrir(p_codigo text) returns json language plpgsql security definer set search_path = public as $$
declare pa provas_alunos; p provas;
begin
  select * into pa from provas_alunos where codigo = upper(trim(p_codigo));
  if pa.id is null then raise exception 'Código não encontrado. Confira com o professor.'; end if;
  select * into p from provas where id = pa.prova_id;
  if not p.online_aberta then raise exception 'Esta prova não está liberada para resposta online agora.'; end if;
  if pa.online_enviado_em is not null or pa.corrigido_em is not null then raise exception 'Esta prova já foi enviada.'; end if;
  return json_build_object(
    'aluno', (select split_part(nome, ' ', 1) from alunos where id = pa.aluno_id),
    'titulo', p.titulo, 'componente', (select nome from componentes where id = p.componente_id), 'turma', (select nome from turmas where id = p.turma_id),
    'questoes', (select json_agg(json_build_object('enunciado', q.enunciado, 'formato', q.formato, 'linhas', q.linhas,
                   'alternativas', case when q.formato = 'aberta' then '{}'::text[] else q.alternativas end, 'imagem', q.imagem, 'fonte', q.fonte, 'adaptada', q.adaptada) order by o.n)
                 from unnest(pa.ordem) with ordinality o(i, n) join questoes q on q.id = p.questoes[o.i]));
end $$;

-- O aluno envia as marcações e, nas abertas, o texto. A marcação da aberta é só do professor: o que vier do aluno é descartado.
drop function if exists public.prova_online_enviar(text, int[]);
create or replace function public.prova_online_enviar(p_codigo text, p_respostas int[], p_textos text[] default null) returns json language plpgsql security definer set search_path = public as $$
declare pa provas_alunos; p provas; r int[]; tx text[];
begin
  select * into pa from provas_alunos where codigo = upper(trim(p_codigo)) for update;
  if pa.id is null then raise exception 'Código não encontrado.'; end if;
  select * into p from provas where id = pa.prova_id;
  if not p.online_aberta then raise exception 'A prova foi encerrada pelo professor.'; end if;
  if pa.online_enviado_em is not null or pa.corrigido_em is not null then raise exception 'Esta prova já foi enviada.'; end if;
  select array_agg(case when q.formato = 'aberta' then null else p_respostas[o.n] end order by o.n),
         array_agg(case when q.formato = 'aberta' then left(p_textos[o.n], 4000) end order by o.n)
    into r, tx from unnest(pa.ordem) with ordinality o(i, n) left join questoes q on q.id = p.questoes[o.i];
  update provas_alunos set respostas = r, textos = tx, acertos = pontos_da_prova(p.questoes, pa.ordem, r), corrigido_em = now(), online_enviado_em = now() where id = pa.id;
  return json_build_object('ok', true);
end $$;
revoke execute on function public.prova_online_enviar(text, int[], text[]) from public;
grant execute on function public.prova_online_enviar(text, int[], text[]) to anon, authenticated;
select 'ok' as resultado;
