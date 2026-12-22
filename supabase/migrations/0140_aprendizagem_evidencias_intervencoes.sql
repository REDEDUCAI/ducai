-- DUCAI 0140 (pedido do usuário, 22/12/2026): ferramentas de aprendizagem (Premium).
-- Mapa da aprendizagem e cobertura curricular são CALCULADOS dos planos, do diário e das provas: não têm tabela.
-- Aqui ficam só os registros novos: evidências, intervenções (recomposição) e as decisões do professor
-- sobre os avisos do assistente de coerência.
-- Acesso: professor do componente, dono da turma própria ou pedagogo da turma da rede (escreve_diario).
-- Nem o administrador da plataforma nem professores de outros componentes leem estes registros em turma própria.

create table if not exists public.evidencias (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  habilidade text not null check (length(habilidade) between 3 and 40),
  data date not null default public.hoje_br(),
  alunos uuid[] not null default '{}', -- vazio = a turma toda
  tipo text not null default 'observacao' check (tipo in ('observacao', 'producao', 'atividade', 'avaliacao', 'outro')),
  nivel text check (nivel in ('inicial', 'parcial', 'consistente', 'retomar')), -- opcional: evidência não é nota
  texto text not null check (length(trim(texto)) between 3 and 2000),
  intervencao_id uuid,
  historico jsonb not null default '[]', -- versões anteriores do texto e da classificação
  autor_id uuid references public.perfis(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluida_em timestamptz
);
create index if not exists evidencias_turma on public.evidencias (turma_id, componente_id, habilidade);

create table if not exists public.intervencoes (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  habilidade text not null check (length(habilidade) between 3 and 40),
  titulo text not null check (length(trim(titulo)) between 3 and 160),
  alunos uuid[] not null default '{}', -- grupo temporário; vazio = a turma toda
  motivo text, objetivo text, estrategia text, atividade text, recursos text,
  inicio date, revisao date,
  verificacao text, -- como verificar de novo a aprendizagem
  status text not null default 'planejada' check (status in ('planejada', 'andamento', 'concluida', 'cancelada')),
  concluida_em date,
  autor_id uuid references public.perfis(id) on delete set null default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  excluida_em timestamptz
);
create index if not exists intervencoes_turma on public.intervencoes (turma_id, componente_id, habilidade);
do $$ begin
  alter table public.evidencias add constraint evidencias_intervencao_fk foreign key (intervencao_id) references public.intervencoes(id) on delete set null;
exception when duplicate_object then null; end $$;

create table if not exists public.coerencia_decisoes (
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  chave text not null check (length(chave) between 3 and 200),
  decisao text not null check (decisao in ('resolvido', 'ignorado')),
  autor_id uuid references public.perfis(id) on delete set null default auth.uid(),
  em timestamptz not null default now(),
  primary key (turma_id, componente_id, chave)
);

-- Regras comuns: autoria, histórico e alunos sempre da mesma turma
create or replace function public.aprendizagem_regras() returns trigger language plpgsql security definer set search_path = public as $$
declare novos uuid[];
begin
  novos := new.alunos;
  if tg_op = 'INSERT' then
    new.autor_id := auth.uid(); new.criado_em := now();
  else
    if new.turma_id <> old.turma_id or new.componente_id <> old.componente_id then raise exception 'O registro não muda de turma nem de componente.'; end if;
    new.autor_id := old.autor_id; new.criado_em := old.criado_em;
    novos := array(select unnest(new.alunos) except select unnest(old.alunos));
    if tg_table_name = 'evidencias' then
      new.historico := old.historico;
      -- Correções feitas em até 10 minutos fazem parte da digitação; depois disso, guarda a versão anterior
      if (new.texto, new.nivel, new.habilidade) is distinct from (old.texto, old.nivel, old.habilidade) and old.atualizado_em < now() - interval '10 minutes' then
        new.historico := old.historico || jsonb_build_object('texto', old.texto, 'nivel', old.nivel, 'habilidade', old.habilidade, 'em', now(), 'por', auth.uid());
      end if;
    end if;
  end if;
  new.atualizado_em := now();
  if exists (select 1 from unnest(novos) a where not exists (select 1 from alunos x where x.id = a and x.turma_id = new.turma_id)) then
    raise exception 'Escolha só alunos desta turma.'; end if;
  if tg_table_name = 'evidencias' then
    if new.data > hoje_turma(new.turma_id) then raise exception 'A evidência é do que já aconteceu: a data não pode ser futura.'; end if;
    if new.intervencao_id is not null and not exists (select 1 from intervencoes i where i.id = new.intervencao_id and i.turma_id = new.turma_id and i.componente_id = new.componente_id) then
      raise exception 'A intervenção é de outra turma ou componente.'; end if;
  end if;
  return new;
end $$;
revoke execute on function public.aprendizagem_regras() from public, anon, authenticated;

-- Excluir o aluno apaga o que é só dele (LGPD); o registro de um aluno nunca vira "da turma toda"
create or replace function public.aprendizagem_aluno_excluido() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from evidencias where turma_id = old.turma_id and alunos = array[old.id];
  delete from intervencoes where turma_id = old.turma_id and alunos = array[old.id];
  update evidencias set alunos = array_remove(alunos, old.id) where turma_id = old.turma_id and old.id = any(alunos);
  update intervencoes set alunos = array_remove(alunos, old.id) where turma_id = old.turma_id and old.id = any(alunos);
  return old;
end $$;
revoke execute on function public.aprendizagem_aluno_excluido() from public, anon, authenticated;
drop trigger if exists aprendizagem_aluno_excluido on public.alunos;
create trigger aprendizagem_aluno_excluido after delete on public.alunos for each row execute function public.aprendizagem_aluno_excluido();

do $$ declare t text; begin
  foreach t in array array['evidencias', 'intervencoes', 'coerencia_decisoes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_turma', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.escreve_diario(turma_id, componente_id)) with check (public.escreve_diario(turma_id, componente_id))', t || '_turma', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('drop trigger if exists trava_ano on public.%I', t);
    execute format('create trigger trava_ano before insert or update on public.%I for each row execute function public.trava_ano(%L)', t, 'turma_id');
    if t <> 'coerencia_decisoes' then
      execute format('drop trigger if exists regras on public.%I', t);
      execute format('create trigger regras before insert or update on public.%I for each row execute function public.aprendizagem_regras()', t);
    end if;
  end loop;
end $$;
-- Evidências e intervenções não são apagadas pela tela: saem da lista (excluida_em)
grant select, insert, update on public.evidencias, public.intervencoes to authenticated;
revoke delete, truncate on public.evidencias, public.intervencoes from authenticated;
grant select, insert, update, delete on public.coerencia_decisoes to authenticated;
select 'ok' as resultado;
