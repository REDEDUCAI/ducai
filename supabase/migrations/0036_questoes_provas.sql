-- Banco de questões objetivas e provas da turma (premissa DUCAI: Planejamento, Avaliação e Monitoramento)
create table if not exists public.questoes (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid not null default auth.uid() references public.perfis(id) on delete set null,
  escola_id uuid references public.escolas(id) on delete set null,
  componente_id uuid not null references public.componentes(id),
  ano int not null check (ano between 1 and 12),
  habilidade text not null, trimestre int check (trimestre between 1 and 3),
  nivel text not null default 'medio' check (nivel in ('facil', 'medio', 'dificil')),
  enunciado text not null, alternativas text[] not null check (array_length(alternativas, 1) between 2 and 5),
  correta int not null check (correta >= 0 and correta < 5), fonte text,
  situacao text not null default 'rascunho' check (situacao in ('rascunho', 'aprovada')),
  aprovada_por uuid references public.perfis(id), criado_em timestamptz not null default now());
create index if not exists questoes_busca on public.questoes (componente_id, ano, habilidade);
alter table public.questoes enable row level security;
drop policy if exists questoes_ler on public.questoes;
create policy questoes_ler on public.questoes for select to authenticated using (situacao = 'aprovada' or autor_id = auth.uid() or public.eh_admin() or public.eh_pedagogo_da(escola_id));
drop policy if exists questoes_criar on public.questoes;
create policy questoes_criar on public.questoes for insert to authenticated with check (autor_id = auth.uid() and situacao = 'rascunho');
drop policy if exists questoes_editar on public.questoes;
create policy questoes_editar on public.questoes for update to authenticated
  using ((autor_id = auth.uid() and situacao = 'rascunho') or public.eh_admin() or public.eh_pedagogo_da(escola_id))
  with check (public.eh_admin() or public.eh_pedagogo_da(escola_id) or situacao = 'rascunho');
drop policy if exists questoes_apagar on public.questoes;
create policy questoes_apagar on public.questoes for delete to authenticated using ((autor_id = auth.uid() and situacao = 'rascunho') or public.eh_admin());
grant select, insert, update, delete on public.questoes to authenticated;

create table if not exists public.provas (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  tipo text not null check (tipo in ('avaliacao', 'diagnostica', 'monitoramento')),
  trimestre int check (trimestre between 1 and 3), titulo text not null, data date,
  habilidades text[] not null default '{}', questoes uuid[] not null default '{}',
  criado_por uuid not null default auth.uid() references public.perfis(id), criado_em timestamptz not null default now());
create table if not exists public.provas_alunos (
  id uuid primary key default gen_random_uuid(),
  prova_id uuid not null references public.provas(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  codigo text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 8)),
  ordem int[] not null, respostas int[], acertos int, corrigido_em timestamptz, corrigido_por uuid references public.perfis(id),
  unique (prova_id, aluno_id));
create or replace function public.pode_prova_turma(p_turma uuid, p_comp uuid) returns boolean language sql stable security definer set search_path = public as $$
  select gere_turma(p_turma) or leciona(p_turma, p_comp) or exists (select 1 from turmas where id = p_turma and dono_id = auth.uid())
$$;
alter table public.provas enable row level security;
alter table public.provas_alunos enable row level security;
drop policy if exists provas_todas on public.provas;
create policy provas_todas on public.provas for all to authenticated using (public.pode_prova_turma(turma_id, componente_id)) with check (public.pode_prova_turma(turma_id, componente_id));
drop policy if exists provas_alunos_todas on public.provas_alunos;
create policy provas_alunos_todas on public.provas_alunos for all to authenticated
  using (exists (select 1 from provas p where p.id = prova_id and public.pode_prova_turma(p.turma_id, p.componente_id)))
  with check (exists (select 1 from provas p where p.id = prova_id and public.pode_prova_turma(p.turma_id, p.componente_id)));
grant select, insert, update, delete on public.provas, public.provas_alunos to authenticated;
grant execute on function public.pode_prova_turma(uuid, uuid) to authenticated;

-- Correção: confere as respostas com o gabarito da ordem do aluno
create or replace function public.corrigir_prova(p_id uuid, p_respostas int[]) returns int language plpgsql security definer set search_path = public as $$
declare pa provas_alunos; p provas; n int := 0; i int;
begin
  select * into pa from provas_alunos where id = p_id; select * into p from provas where id = pa.prova_id;
  if not pode_prova_turma(p.turma_id, p.componente_id) then raise exception 'Sem acesso.'; end if;
  for i in 1 .. coalesce(array_length(pa.ordem, 1), 0) loop
    if p_respostas[i] is not null and p_respostas[i] = (select correta from questoes where id = p.questoes[pa.ordem[i]]) then n := n + 1; end if;
  end loop;
  update provas_alunos set respostas = p_respostas, acertos = n, corrigido_em = now(), corrigido_por = auth.uid() where id = p_id;
  return n;
end $$;
grant execute on function public.corrigir_prova(uuid, int[]) to authenticated;
select 'ok' resultado;
alter table public.questoes add column if not exists descritor text;
