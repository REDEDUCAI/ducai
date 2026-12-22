-- DUCAI 0161 (pedido do usuário, 22/12/2026): Minha Jornada Docente (Premium) e Pulso do Educador.
-- A Jornada não guarda nada: reúne, em uma consulta só, o que já existe nas turmas próprias do professor.
create or replace function public.minha_jornada(p_ano int, p_escola uuid default null) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare h date := hoje_br(); seg date := h - (extract(isodow from h)::int - 1); r jsonb;
begin
  if limite_plano('jornada') = 0 then raise exception 'Este recurso não faz parte do seu plano.'; end if;
  with tu as (select id, nome from turmas where dono_id = auth.uid() and not arquivada and ano_letivo = p_ano and (p_escola is null or escola_id = p_escola)),
  ps as (select s.*, tu.nome as turma, c.nome as comp from planos_semanais s join tu on tu.id = s.turma_id join componentes c on c.id = s.componente_id where s.semana_inicio between h - 40 and h + 14),
  au as (select distinct on (ps.turma_id, ps.componente_id, a->>'data') ps.turma_id, ps.componente_id, ps.turma, ps.comp, (a->>'data')::date as data, nullif(trim(a->>'conteudo'), '') as conteudo,
      exists (select 1 from diario_aulas d where d.turma_id = ps.turma_id and d.componente_id = ps.componente_id and d.data = (a->>'data')::date) as chamada
    from ps cross join lateral jsonb_array_elements(ps.aulas) a where a->>'data' ~ '^\d{4}-\d\d-\d\d$' and coalesce(a->>'situacao', '') <> 'nao_aplicada'),
  iv as (select i.*, tu.nome as turma from intervencoes i join tu on tu.id = i.turma_id where i.excluida_em is null and i.status in ('planejada', 'andamento')),
  ev as (select e.*, tu.nome as turma from evidencias e join tu on tu.id = e.turma_id where e.excluida_em is null),
  hb as (select distinct tu.id as turma_id, p.componente_id, x as hab from planos_trimestrais p join tu on tu.id = any(p.turmas_ids || p.turma_id) cross join lateral unnest(p.habilidades) x where p.ano_letivo = p_ano)
  select jsonb_build_object(
    'hoje', h, 'turmas', (select count(*) from tu),
    'aulas', coalesce((select jsonb_agg(jsonb_build_object('turma', turma, 'comp', comp, 'conteudo', left(conteudo, 160), 'chamada', chamada) order by turma, comp) from au where data = h), '[]'),
    'proximas', coalesce((select jsonb_agg(x) from (select jsonb_build_object('data', data, 'turma', turma, 'comp', comp, 'conteudo', left(conteudo, 160)) x from au where data > h and data <= h + 7 order by data, turma, comp limit 6) q), '[]'),
    'compromissos', coalesce((select jsonb_agg(jsonb_build_object('titulo', titulo, 'inicio', inicio, 'dia_inteiro', dia_inteiro, 'prioridade', prioridade) order by inicio) from compromissos
      where perfil_id = auth.uid() and escola_id is not distinct from p_escola and situacao = 'pendente' and (inicio at time zone 'America/Sao_Paulo')::date = h), '[]'),
    'sem_chamada', (select count(*) from au where data between h - 30 and h - 1 and not chamada),
    'sem_conteudo', (select count(*) from diario_aulas d join tu on tu.id = d.turma_id where d.data between h - 30 and h and coalesce(trim(d.conteudo), '') = ''),
    'provas', coalesce((select jsonb_agg(x) from (select jsonb_build_object('id', p.id, 'titulo', p.titulo, 'turma', tu.nome, 'faltam', count(*)) x from provas p join tu on tu.id = p.turma_id join provas_alunos pa on pa.prova_id = p.id
      where pa.corrigido_em is null and p.data between h - 60 and h group by p.id, p.titulo, tu.nome, p.data order by p.data limit 5) q), '[]'),
    -- Quem planejou esta semana e ainda não planejou a próxima (não cobra nas férias)
    'semana_seguinte', coalesce((select jsonb_agg(distinct turma || ' · ' || comp) from ps a where semana_inicio = seg and not exists (select 1 from ps b where b.turma_id = a.turma_id and b.componente_id = a.componente_id and b.semana_inicio = seg + 7)), '[]'),
    'intervencoes', coalesce((select jsonb_agg(x) from (select jsonb_build_object('titulo', titulo, 'turma', turma, 'turma_id', turma_id, 'comp_id', componente_id, 'revisao', revisao, 'vencida', coalesce(revisao < h, false)) x from iv order by revisao nulls last limit 5) q), '[]'),
    'evidencias', coalesce((select jsonb_agg(x) from (select jsonb_build_object('data', data, 'habilidade', habilidade, 'turma', turma, 'texto', left(texto, 140)) x from ev order by data desc, criado_em desc limit 3) q), '[]'),
    'habilidades', (select count(*) from hb), 'com_evidencia', (select count(*) from hb where exists (select 1 from ev where ev.turma_id = hb.turma_id and ev.componente_id = hb.componente_id and ev.habilidade = hb.hab)),
    'documentos', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'titulo', titulo, 'dono', dono)) from meus_documentos() where novo), '[]')
  ) into r;
  return r;
end $$;

-- Pulso do Educador: uma pergunta curta por vez, voluntária. Cada um lê só a própria resposta; o resultado só aparece somado e com 10 respostas ou mais.
create table if not exists public.pulso_perguntas (id int primary key, texto text not null unique, opcoes text[] not null, ativa boolean not null default true);
create table if not exists public.pulso_respostas (
  pergunta_id int not null references public.pulso_perguntas(id) on delete cascade,
  perfil_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  opcao int not null check (opcao >= 1), em timestamptz not null default now(), primary key (pergunta_id, perfil_id));
insert into public.pulso_perguntas (id, texto, opcoes) values
  (1, 'O que mais toma o seu tempo fora da sala de aula?', '{"Planejar as aulas","Preparar materiais e atividades","Elaborar e corrigir provas","Preencher diários e relatórios"}'),
  (2, 'Qual é o seu maior desafio com as turmas hoje?', '{"Diferentes níveis de aprendizagem","Participação e interesse dos alunos","Convivência e indisciplina","Inclusão de alunos com deficiência"}'),
  (3, 'Sobre qual tema você gostaria de aprender mais?', '{"Recomposição da aprendizagem","Educação inclusiva","Tecnologias na sala de aula","Avaliação da aprendizagem"}'),
  (4, 'O que mais ajudaria você na DUCAI agora?', '{"Mais questões prontas","Mais modelos de atividades","Mais relatórios da turma","Mais facilidade no celular"}')
on conflict (id) do nothing;
create or replace function public.pulso_regras() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.em := now();
  if not exists (select 1 from pulso_perguntas where id = new.pergunta_id and ativa and new.opcao <= cardinality(opcoes)) then raise exception 'Escolha uma das opções.'; end if;
  return new;
end $$;
drop trigger if exists regras on public.pulso_respostas; create trigger regras before insert or update on public.pulso_respostas for each row execute function public.pulso_regras();
create or replace function public.pulso_resultados() returns table (id int, texto text, opcoes text[], respondi boolean, total int, votos int[]) language sql stable security definer set search_path = public as $$
  select p.id, p.texto, p.opcoes, exists (select 1 from pulso_respostas r where r.pergunta_id = p.id and r.perfil_id = auth.uid()), case when t.n >= 10 then t.n end,
    case when t.n >= 10 then (select array_agg((select count(*)::int from pulso_respostas r where r.pergunta_id = p.id and r.opcao = o) order by o) from generate_subscripts(p.opcoes, 1) o) end
  from pulso_perguntas p cross join lateral (select count(*)::int as n from pulso_respostas r where r.pergunta_id = p.id) t where p.ativa order by p.id
$$;
alter table public.pulso_perguntas enable row level security; alter table public.pulso_respostas enable row level security;
revoke all on public.pulso_perguntas, public.pulso_respostas from anon, authenticated;
drop policy if exists pulso_minha on public.pulso_respostas;
create policy pulso_minha on public.pulso_respostas for all to authenticated using (perfil_id = auth.uid()) with check (perfil_id = auth.uid());
grant select, delete on public.pulso_respostas to authenticated; grant insert (pergunta_id, opcao) on public.pulso_respostas to authenticated;
revoke execute on function public.minha_jornada(int, uuid), public.pulso_regras(), public.pulso_resultados() from public, anon, authenticated;
grant execute on function public.minha_jornada(int, uuid), public.pulso_resultados() to authenticated;
select 'ok' as resultado;
