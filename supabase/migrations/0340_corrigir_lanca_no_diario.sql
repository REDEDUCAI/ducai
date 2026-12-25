-- DUCAI 0340 (pedido do usuário, 25/12/2026): corrigir a prova (manual, câmera ou online) já lança a nota no diário.
-- A diagnóstica só vale nota se o professor escolher a avaliação (nunca pelo nome). Diário fechado ou ano encerrado não impedem a correção: a tela avisa o motivo.
alter table public.provas add column if not exists diario_av uuid references public.notas_avaliacoes(id) on delete set null;
alter table public.provas add column if not exists diario_fora boolean not null default false;

-- Avaliação do diário que recebe a prova: a escolhida pelo professor ou a de mesmo nome no trimestre
create or replace function public.prova_av(p public.provas) returns public.notas_avaliacoes language sql stable security definer set search_path = public as $$
  select a.* from notas_avaliacoes a join turmas t on t.id = p.turma_id
   where a.turma_id = p.turma_id and a.componente_id = p.componente_id and a.ano_letivo = t.ano_letivo
     and (a.id = p.diario_av or (p.diario_av is null and p.tipo <> 'diagnostica' and a.trimestre = coalesce(p.trimestre, tri_da_data(p.turma_id, p.data)) and lower(trim(a.nome)) = lower(trim(p.titulo))))
   limit 1
$$;

-- Lança a nota de um aluno. Devolve '' quando lançou (ou não há o que lançar) e o motivo quando não pôde
create or replace function public.lancar_prova_diario(p_id uuid) returns text language plpgsql security definer set search_path = public as $$
declare pa provas_alunos; p provas; av notas_avaliacoes; n numeric; ano int;
begin
  select * into pa from provas_alunos where id = p_id;
  select * into p from provas where id = pa.prova_id;
  if pa.corrigido_em is null or p.turma_id is null or p.diario_fora or (p.tipo = 'diagnostica' and p.diario_av is null) then return ''; end if;
  -- Questão aberta ainda sem marcação: a nota está incompleta
  if exists (select 1 from unnest(pa.ordem) with ordinality o(i, k) join questoes q on q.id = p.questoes[o.i]
              where q.formato = 'aberta' and pa.respostas[o.k] is null) then return 'Há questões abertas sem marcação.'; end if;
  n := coalesce(pa.nota, p.valor * pa.acertos / array_length(p.questoes, 1)) / nullif(p.valor, 0);
  if n is null then return ''; end if;
  if p.tipo in ('final', 'noa') then
    select ano_letivo into ano from turmas where id = p.turma_id;
    execute format('insert into %I(turma_id, componente_id, ano_letivo, aluno_id, nota, data) values ($1,$2,$3,$4,$5,$6)
        on conflict (turma_id, componente_id, ano_letivo, aluno_id) do update set nota = excluded.nota, atualizado_em = now()',
      case p.tipo when 'final' then 'notas_recuperacao_final' else 'notas_noa' end)
      using p.turma_id, p.componente_id, ano, pa.aluno_id, least(100, round(n * 100, 2)), p.data;
    return '';
  end if;
  av := prova_av(p);
  if av.id is null then return 'Escolha em qual avaliação do diário entra esta prova.'; end if;
  n := least(av.valor, round(n * av.valor, 2));
  if p.tipo = 'paralela' then
    -- A paralela só vale para quem ficou abaixo de 60% na avaliação
    if exists (select 1 from notas_lancamentos where avaliacao_id = av.id and aluno_id = pa.aluno_id and nota < av.valor * 0.6) then
      insert into notas_paralela(avaliacao_id, aluno_id, nota, nao_fez) values (av.id, pa.aluno_id, n, false)
        on conflict (avaliacao_id, aluno_id) do update set nota = excluded.nota, nao_fez = false;
    end if;
  else
    insert into notas_lancamentos(avaliacao_id, aluno_id, nota) values (av.id, pa.aluno_id, n)
      on conflict (avaliacao_id, aluno_id) do update set nota = excluded.nota;
  end if;
  return '';
exception when others then return sqlerrm;
end $$;

create or replace function public.prova_vai_ao_diario() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.corrigido_em is not null then perform lancar_prova_diario(new.id); end if;
  return null;
end $$;
drop trigger if exists prova_vai_ao_diario on public.provas_alunos;
create trigger prova_vai_ao_diario after insert or update of respostas, acertos, nota, corrigido_em on public.provas_alunos for each row execute function public.prova_vai_ao_diario();

-- Situação para a tela. Com p_aplicar, grava a escolha e lança as provas já corrigidas
create or replace function public.prova_diario(p_prova uuid, p_aplicar boolean default false, p_av uuid default null, p_fora boolean default false)
returns json language plpgsql security definer set search_path = public as $$
declare p provas; av notas_avaliacoes; x record; m text; motivo text := ''; tri int; ano int; lancadas int := 0; corrigidas int;
begin
  select * into p from provas where id = p_prova;
  if p.turma_id is null or not pode_prova_turma(p.turma_id, p.componente_id) then raise exception 'Sem acesso.'; end if;
  select ano_letivo into ano from turmas where id = p.turma_id;
  if p_aplicar then
    if p_av is not null and not exists (select 1 from notas_avaliacoes where id = p_av and turma_id = p.turma_id and componente_id = p.componente_id and ano_letivo = ano)
      then raise exception 'Avaliação de outra turma ou disciplina.'; end if;
    update provas set diario_av = p_av, diario_fora = p_fora where id = p_prova returning * into p;
    for x in select id from provas_alunos where prova_id = p_prova and corrigido_em is not null loop
      m := lancar_prova_diario(x.id); if m <> '' then motivo := m; end if;
    end loop;
  end if;
  av := prova_av(p);
  tri := coalesce(av.trimestre, p.trimestre, tri_da_data(p.turma_id, p.data), 1);
  select count(*) into corrigidas from provas_alunos where prova_id = p_prova and corrigido_em is not null;
  select count(*) into lancadas from provas_alunos y where y.prova_id = p_prova and y.corrigido_em is not null and case p.tipo
    when 'final' then exists (select 1 from notas_recuperacao_final where turma_id = p.turma_id and componente_id = p.componente_id and ano_letivo = ano and aluno_id = y.aluno_id)
    when 'noa' then exists (select 1 from notas_noa where turma_id = p.turma_id and componente_id = p.componente_id and ano_letivo = ano and aluno_id = y.aluno_id)
    when 'paralela' then exists (select 1 from notas_paralela where avaliacao_id = av.id and aluno_id = y.aluno_id)
    else exists (select 1 from notas_lancamentos where avaliacao_id = av.id and aluno_id = y.aluno_id) end;
  if motivo = '' and not p.diario_fora and (p.tipo <> 'diagnostica' or av.id is not null) then
    if p.tipo not in ('final', 'noa') and av.id is null then motivo := 'Escolha em qual avaliação do diário entra esta prova.';
    elsif p.tipo not in ('final', 'noa') and diario_travado(p.turma_id, p.componente_id, ano, tri) then motivo := format('O diário do %sº trimestre está fechado. Peça ao pedagogo para desbloquear.', tri);
    end if;
  end if;
  return json_build_object('avaliacao', av.id, 'nome', av.nome, 'fora', p.diario_fora, 'trimestre', tri, 'motivo', motivo, 'lancadas', lancadas, 'corrigidas', corrigidas,
    'opcoes', (select coalesce(json_agg(json_build_object('id', a.id, 'nome', a.nome, 'valor', a.valor, 'trimestre', a.trimestre) order by a.trimestre, a.ordem), '[]'::json)
                 from notas_avaliacoes a where a.turma_id = p.turma_id and a.componente_id = p.componente_id and a.ano_letivo = ano));
end $$;

revoke execute on function public.prova_av(public.provas), public.lancar_prova_diario(uuid), public.prova_vai_ao_diario(), public.prova_diario(uuid, boolean, uuid, boolean) from public, anon, authenticated;
grant execute on function public.prova_diario(uuid, boolean, uuid, boolean) to authenticated;
