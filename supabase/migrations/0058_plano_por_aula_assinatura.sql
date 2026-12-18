-- DUCAI 0058 (pedido do usuário, 18/12/2026): plano semanal com previsão por aula (que vai para o diário depois de
-- confirmada pelo pedagogo), histórico da avaliação dos planos e assinatura eletrônica simples do diário por trimestre
-- (Lei 14.063/2020, art. 4º, I).

-- ===== Previsão por aula =====
-- aulas: [{data, n, habilidades[], conteudo, metodologia, avaliacao, situacao (null|aplicada|nao_aplicada), motivo, avaliado_por, avaliado_em}]
alter table public.planos_semanais add column if not exists aulas jsonb not null default '[]';

-- Histórico da avaliação do plano semanal (o do trimestral já existe desde a 0019): quem, quando e por quê
create table if not exists public.planos_semanais_historico (
  id uuid primary key default gen_random_uuid(),
  plano_id uuid not null references public.planos_semanais(id) on delete cascade,
  acao text not null,
  por uuid references public.perfis(id) default auth.uid(),
  observacao text,
  em timestamptz not null default now()
);
create index if not exists psh_plano on public.planos_semanais_historico (plano_id, em);
alter table public.planos_semanais_historico enable row level security;
create policy psh_ler on public.planos_semanais_historico for select to authenticated using (
  exists (select 1 from planos_semanais p where p.id = plano_id and (p.professor_id = auth.uid() or gere_turma(p.turma_id))));
grant select on public.planos_semanais_historico to authenticated;
create or replace function public.registrar_historico_semanal() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into planos_semanais_historico (plano_id, acao, por) values (new.id, new.status, auth.uid());
  end if;
  if tg_op = 'UPDATE' and new.observacao_pedagogo is distinct from old.observacao_pedagogo and coalesce(new.observacao_pedagogo, '') <> '' then
    insert into planos_semanais_historico (plano_id, acao, por, observacao) values (new.id, 'observação do pedagogo', auth.uid(), new.observacao_pedagogo);
  end if;
  return new;
end $$;
drop trigger if exists registrar_historico_semanal on public.planos_semanais;
create trigger registrar_historico_semanal after insert or update on public.planos_semanais for each row execute function public.registrar_historico_semanal();

-- Pedagogo confirma se a aula prevista foi dada; se foi, ela entra no diário (data, nº de aulas e conteúdo)
create or replace function public.avaliar_aula_plano(p_plano uuid, p_idx int, p_situacao text, p_motivo text default null) returns void language plpgsql security definer set search_path = public as $$
declare p record; a jsonb; cont text;
begin
  select * into p from planos_semanais where id = p_plano;
  if p is null or not gere_turma(p.turma_id) then raise exception 'Só o pedagogo da turma avalia as aulas do plano.'; end if;
  if p_situacao not in ('aplicada', 'nao_aplicada') then raise exception 'Situação inválida.'; end if;
  if p_situacao = 'nao_aplicada' and length(trim(coalesce(p_motivo, ''))) < 3 then raise exception 'Informe o motivo de a aula não ter sido dada.'; end if;
  a := p.aulas -> p_idx;
  if a is null then raise exception 'Aula não encontrada no plano.'; end if;
  if (a->>'data')::date > (now() at time zone 'America/Sao_Paulo')::date then raise exception 'A aula ainda não aconteceu.'; end if;
  update planos_semanais set aulas = jsonb_set(aulas, array[p_idx::text], a || jsonb_build_object('situacao', p_situacao, 'motivo', p_motivo, 'avaliado_por', auth.uid(), 'avaliado_em', now()))
   where id = p_plano;
  if p_situacao = 'aplicada' then
    cont := concat_ws(' · ', nullif(a->>'conteudo', ''), case when jsonb_array_length(coalesce(a->'habilidades', '[]')) > 0 then 'Habilidades: ' || (select string_agg(x, ', ') from jsonb_array_elements_text(a->'habilidades') x) end);
    insert into diario_aulas (turma_id, componente_id, data, aulas, conteudo, professor_id)
    values (p.turma_id, p.componente_id, (a->>'data')::date, greatest(1, least(6, coalesce((a->>'n')::int, 1))), cont, p.professor_id)
    on conflict (turma_id, componente_id, data) do update set conteudo = coalesce(nullif(diario_aulas.conteudo, ''), excluded.conteudo);
  end if;
  insert into planos_semanais_historico (plano_id, acao, por, observacao) values (p_plano, 'aula de ' || to_char((a->>'data')::date, 'DD/MM') || ': ' || replace(p_situacao, '_', ' '), auth.uid(), p_motivo);
end $$;
grant execute on function public.avaliar_aula_plano(uuid, int, text, text) to authenticated;

-- ===== Assinatura eletrônica simples do diário (por turma, componente e trimestre) =====
create table if not exists public.diario_assinaturas (
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  ano_letivo int not null,
  trimestre int not null check (trimestre between 1 and 3),
  professor_id uuid not null references public.perfis(id),
  assinado_em timestamptz not null default now(),
  codigo text not null,
  primary key (turma_id, componente_id, ano_letivo, trimestre)
);
alter table public.diario_assinaturas enable row level security;
create policy assin_ler on public.diario_assinaturas for select to authenticated using (le_diario(turma_id));
grant select on public.diario_assinaturas to authenticated;

-- Código de verificação: resumo (MD5) de aulas, conteúdos, faltas, avaliações e notas do trimestre
create or replace function public.diario_codigo(p_turma uuid, p_comp uuid, p_ano int, p_tri int) returns text language sql stable security definer set search_path = public as $$
  with t as (select inicio, fim from trimestres where rede_id = rede_da_turma(p_turma) and ano_letivo = p_ano and numero = p_tri)
  select upper(substr(md5(
    coalesce((select string_agg(d.data || '|' || d.aulas || '|' || coalesce(d.conteudo, '') || '|' ||
              coalesce((select string_agg(f.aluno_id || ':' || f.faltas, ',' order by f.aluno_id) from diario_faltas f where f.aula_id = d.id), ''), ';' order by d.data)
                from diario_aulas d, t where d.turma_id = p_turma and d.componente_id = p_comp and d.data between t.inicio and t.fim), '') || '#' ||
    coalesce((select string_agg(av.nome || '|' || av.valor || '|' ||
              coalesce((select string_agg(l.aluno_id || ':' || l.nota, ',' order by l.aluno_id) from notas_lancamentos l where l.avaliacao_id = av.id), ''), ';' order by av.ordem, av.id)
                from notas_avaliacoes av where av.turma_id = p_turma and av.componente_id = p_comp and av.ano_letivo = p_ano and av.trimestre = p_tri), '')
  ), 1, 12))
$$;
grant execute on function public.diario_codigo(uuid, uuid, int, int) to authenticated;

create or replace function public.assinar_diario(p_turma uuid, p_comp uuid, p_ano int, p_tri int) returns text language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not exists (select 1 from vinculos where turma_id = p_turma and componente_id = p_comp and professor_id = auth.uid())
     and not exists (select 1 from turmas where id = p_turma and dono_id = auth.uid()) then
    raise exception 'Só o professor da disciplina na turma assina o diário.'; end if;
  c := diario_codigo(p_turma, p_comp, p_ano, p_tri);
  insert into diario_assinaturas (turma_id, componente_id, ano_letivo, trimestre, professor_id, codigo)
  values (p_turma, p_comp, p_ano, p_tri, auth.uid(), c)
  on conflict (turma_id, componente_id, ano_letivo, trimestre) do update set professor_id = auth.uid(), assinado_em = now(), codigo = c;
  return c;
end $$;
grant execute on function public.assinar_diario(uuid, uuid, int, int) to authenticated;
