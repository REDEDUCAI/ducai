-- DUCAI 0266 (pedido do usuário, 22/12/2026): Atividades e conquistas e Minha Jornada também na rede.
-- Isolamento: na rede, o professor só alcança as turmas e disciplinas do próprio vínculo; na Conta Pessoal, só as próprias.

-- Cada atividade ou conquista é de quem criou: ninguém vê a de outro professor.
alter table public.turma_atividades add column if not exists autor_id uuid references public.perfis(id) on delete cascade default auth.uid();
update public.turma_atividades a set autor_id = t.dono_id from public.turmas t where t.id = a.turma_id and a.autor_id is null;
drop policy if exists turma_atividades_dono on public.turma_atividades;
create policy turma_atividades_dono on public.turma_atividades for all to authenticated
  using (autor_id = auth.uid() and (public.dona_da_turma(turma_id) or exists (select 1 from public.vinculos v where v.turma_id = turma_atividades.turma_id and v.professor_id = auth.uid())))
  with check (autor_id = auth.uid() and (public.dona_da_turma(turma_id) or exists (select 1 from public.vinculos v where v.turma_id = turma_atividades.turma_id and v.professor_id = auth.uid())));

-- O limite de plano vale só na Conta Pessoal (turma própria)
create or replace function public.limite_conquistas() returns trigger language plpgsql security definer set search_path = public as $$
begin if public.turma_propria(new.turma_id) then perform barrar_limite('conquistas', 0); end if; return new; end $$;

drop function if exists public.minha_jornada(int, uuid);
create or replace function public.minha_jornada(p_ano int, p_escola uuid default null, p_rede boolean default false) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare h date := hoje_br(); seg date := h - (extract(isodow from h)::int - 1); r jsonb;
begin
  if not p_rede and limite_plano('jornada') = 0 then raise exception 'Este recurso não faz parte do seu plano.'; end if;
  with meus as (select turma_id, componente_id from vinculos where professor_id = auth.uid()),
  tu as (select t.id, t.nome from turmas t where not t.arquivada and t.ano_letivo = p_ano and (p_escola is null or t.escola_id = p_escola)
    and case when p_rede then t.dono_id is null and t.id in (select turma_id from meus) else t.dono_id = auth.uid() end),
  ps as (select s.*, tu.nome as turma, c.nome as comp from planos_semanais s join tu on tu.id = s.turma_id join componentes c on c.id = s.componente_id where s.semana_inicio between h - 40 and h + 14 and (not p_rede or (s.turma_id, s.componente_id) in (select turma_id, componente_id from meus))),
  au as (select distinct on (ps.turma_id, ps.componente_id, a->>'data') ps.turma_id, ps.componente_id, ps.turma, ps.comp, (a->>'data')::date as data, nullif(trim(a->>'conteudo'), '') as conteudo,
      exists (select 1 from diario_aulas d where d.turma_id = ps.turma_id and d.componente_id = ps.componente_id and d.data = (a->>'data')::date) as chamada
    from ps cross join lateral jsonb_array_elements(ps.aulas) a where a->>'data' ~ '^\d{4}-\d\d-\d\d$' and coalesce(a->>'situacao', '') <> 'nao_aplicada'),
  iv as (select i.*, tu.nome as turma from intervencoes i join tu on tu.id = i.turma_id where i.excluida_em is null and i.status in ('planejada', 'andamento') and (not p_rede or (i.turma_id, i.componente_id) in (select turma_id, componente_id from meus))),
  ev as (select e.*, tu.nome as turma from evidencias e join tu on tu.id = e.turma_id where e.excluida_em is null and (not p_rede or (e.turma_id, e.componente_id) in (select turma_id, componente_id from meus))),
  hb as (select distinct tu.id as turma_id, p.componente_id, x as hab from planos_trimestrais p join tu on tu.id = any(p.turmas_ids || p.turma_id) cross join lateral unnest(p.habilidades) x where p.ano_letivo = p_ano and (not p_rede or (tu.id, p.componente_id) in (select turma_id, componente_id from meus)))
  select jsonb_build_object(
    'hoje', h, 'turmas', (select count(*) from tu),
    'aulas', coalesce((select jsonb_agg(jsonb_build_object('turma', turma, 'comp', comp, 'conteudo', left(conteudo, 160), 'chamada', chamada) order by turma, comp) from au where data = h), '[]'),
    'proximas', coalesce((select jsonb_agg(x) from (select jsonb_build_object('data', data, 'turma', turma, 'comp', comp, 'conteudo', left(conteudo, 160)) x from au where data > h and data <= h + 7 order by data, turma, comp limit 6) q), '[]'),
    'compromissos', coalesce((select jsonb_agg(jsonb_build_object('titulo', titulo, 'inicio', inicio, 'dia_inteiro', dia_inteiro, 'prioridade', prioridade) order by inicio) from compromissos
      where perfil_id = auth.uid() and escola_id is not distinct from p_escola and situacao = 'pendente' and (inicio at time zone 'America/Sao_Paulo')::date = h), '[]'),
    'sem_chamada', (select count(*) from au where data between h - 30 and h - 1 and not chamada),
    'sem_conteudo', (select count(*) from diario_aulas d join tu on tu.id = d.turma_id where d.data between h - 30 and h and coalesce(trim(d.conteudo), '') = '' and (not p_rede or (d.turma_id, d.componente_id) in (select turma_id, componente_id from meus))),
    'provas', coalesce((select jsonb_agg(x) from (select jsonb_build_object('id', p.id, 'titulo', p.titulo, 'turma', tu.nome, 'faltam', count(*)) x from provas p join tu on tu.id = p.turma_id join provas_alunos pa on pa.prova_id = p.id
      where pa.corrigido_em is null and p.data between h - 60 and h and (not p_rede or (p.turma_id, p.componente_id) in (select turma_id, componente_id from meus)) group by p.id, p.titulo, tu.nome, p.data order by p.data limit 5) q), '[]'),
    -- Quem planejou esta semana e ainda não planejou a próxima (não cobra nas férias)
    'semana_seguinte', coalesce((select jsonb_agg(distinct turma || ' · ' || comp) from ps a where semana_inicio = seg and not exists (select 1 from ps b where b.turma_id = a.turma_id and b.componente_id = a.componente_id and b.semana_inicio = seg + 7)), '[]'),
    'intervencoes', coalesce((select jsonb_agg(x) from (select jsonb_build_object('titulo', titulo, 'turma', turma, 'turma_id', turma_id, 'comp_id', componente_id, 'revisao', revisao, 'vencida', coalesce(revisao < h, false)) x from iv order by revisao nulls last limit 5) q), '[]'),
    'evidencias', coalesce((select jsonb_agg(x) from (select jsonb_build_object('data', data, 'habilidade', habilidade, 'turma', turma, 'texto', left(texto, 140)) x from ev order by data desc, criado_em desc limit 3) q), '[]'),
    'habilidades', (select count(*) from hb), 'com_evidencia', (select count(*) from hb where exists (select 1 from ev where ev.turma_id = hb.turma_id and ev.componente_id = hb.componente_id and ev.habilidade = hb.hab)),
    'documentos', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'titulo', titulo, 'dono', dono)) from meus_documentos() where novo), '[]')
  ) into r;
  return r;
end $$;
revoke execute on function public.minha_jornada(int, uuid, boolean) from public, anon;
grant execute on function public.minha_jornada(int, uuid, boolean) to authenticated;
select 'ok' as resultado;
