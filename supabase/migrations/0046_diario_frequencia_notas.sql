-- DUCAI 0046: Diário de classe (frequência, atestados, notas e recuperação trimestral). Vale para toda a rede.
-- Base: Regimento Comum das Escolas de Guarapari (2010): art. 125, I (mínimo 3 instrumentos por trimestre),
-- art. 134, §4º (30/30/40), art. 137 (60 pontos e 75% de frequência), arts. 142-143 (recuperação trimestral até 60% do valor do trimestre).
-- Exercícios domiciliares como compensação de ausência: Decreto-Lei 1.044/1969 e Lei 6.202/1975.

create or replace function public.pontos_trimestre(p_tri int) returns numeric language sql immutable as $$
  select case p_tri when 1 then 30 when 2 then 30 when 3 then 40 end::numeric
$$;

-- Lê o diário: gestor da turma, professor com vínculo na turma ou dono (turma própria)
create or replace function public.le_diario(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select gere_turma(p_turma) or exists (select 1 from vinculos v where v.turma_id = p_turma and v.professor_id = auth.uid())
    or exists (select 1 from turmas where id = p_turma and dono_id = auth.uid())
$$;
-- Escreve no diário: gestor (confere e corrige, art. 48) ou professor do componente
create or replace function public.escreve_diario(p_turma uuid, p_comp uuid) returns boolean language sql stable security definer set search_path = public as $$
  select gere_turma(p_turma) or exists (select 1 from vinculos v where v.turma_id = p_turma and v.componente_id = p_comp and v.professor_id = auth.uid())
    or exists (select 1 from turmas where id = p_turma and dono_id = auth.uid())
$$;
grant execute on function public.le_diario(uuid), public.escreve_diario(uuid, uuid), public.pontos_trimestre(int) to authenticated;

-- FREQUÊNCIA
create table if not exists public.diario_aulas (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  data date not null,
  aulas int not null default 1 check (aulas between 1 and 6),
  conteudo text,
  professor_id uuid references public.perfis(id) default auth.uid(),
  atualizado_em timestamptz not null default now(),
  unique (turma_id, componente_id, data)
);
create table if not exists public.diario_faltas (
  aula_id uuid not null references public.diario_aulas(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  faltas int not null check (faltas between 1 and 6),
  primary key (aula_id, aluno_id)
);
create table if not exists public.atestados (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  tipo text not null check (tipo in ('atestado_medico', 'exercicios_domiciliares', 'outro')),
  inicio date not null,
  fim date not null check (fim >= inicio),
  descricao text,
  registrado_por uuid references public.perfis(id) default auth.uid(),
  criado_em timestamptz not null default now()
);

-- NOTAS
create table if not exists public.notas_avaliacoes (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  ano_letivo int not null,
  trimestre int not null check (trimestre between 1 and 3),
  ordem int not null default 1,
  nome text not null check (length(trim(nome)) > 0),
  tipo text,
  data date,
  valor numeric(5,2) not null check (valor > 0),
  origem text not null default 'manual' check (origem in ('plano', 'manual')),
  criado_por uuid references public.perfis(id) default auth.uid(),
  criado_em timestamptz not null default now()
);
create index if not exists notas_av_turma on public.notas_avaliacoes (turma_id, componente_id, ano_letivo, trimestre);
create table if not exists public.notas_lancamentos (
  avaliacao_id uuid not null references public.notas_avaliacoes(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  nota numeric(5,2) not null check (nota >= 0),
  atualizado_em timestamptz not null default now(),
  primary key (avaliacao_id, aluno_id)
);
create table if not exists public.notas_recuperacao (
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  ano_letivo int not null,
  trimestre int not null check (trimestre between 1 and 3),
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  nota numeric(5,2) not null check (nota >= 0),
  data date,
  conteudos text,
  atualizado_em timestamptz not null default now(),
  primary key (turma_id, componente_id, ano_letivo, trimestre, aluno_id)
);

-- Regras das avaliações: até 6 por trimestre, soma até o valor do trimestre, valor não fica abaixo de nota já lançada
create or replace function public.notas_av_regras() returns trigger language plpgsql security definer set search_path = public as $$
declare n int; soma numeric; maior numeric;
begin
  select count(*), coalesce(sum(valor), 0) into n, soma from notas_avaliacoes
   where turma_id = new.turma_id and componente_id = new.componente_id and ano_letivo = new.ano_letivo and trimestre = new.trimestre and id <> new.id;
  if n + 1 > 6 then raise exception 'Cada trimestre pode ter no máximo 6 avaliações.'; end if;
  if soma + new.valor > pontos_trimestre(new.trimestre) then
    raise exception 'A soma das avaliações passa de % pontos, o valor do %º trimestre.', pontos_trimestre(new.trimestre), new.trimestre; end if;
  if tg_op = 'UPDATE' then
    select max(nota) into maior from notas_lancamentos where avaliacao_id = new.id;
    if maior > new.valor then raise exception 'Já há nota % lançada nesta avaliação; o valor não pode ser menor.', maior; end if;
  end if;
  return new;
end $$;
drop trigger if exists notas_av_regras on public.notas_avaliacoes;
create constraint trigger notas_av_regras after insert or update on public.notas_avaliacoes deferrable initially deferred for each row execute function public.notas_av_regras();

-- Mínimo de 3 avaliações (art. 125, I): conferido ao fim da transação
create or replace function public.notas_av_minimo() returns trigger language plpgsql security definer set search_path = public as $$
declare r record; n int;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  select count(*) into n from notas_avaliacoes where turma_id = r.turma_id and componente_id = r.componente_id and ano_letivo = r.ano_letivo and trimestre = r.trimestre;
  if n between 1 and 2 then raise exception 'O trimestre precisa de no mínimo 3 avaliações (Regimento, art. 125, I).'; end if;
  return null;
end $$;
drop trigger if exists notas_av_minimo on public.notas_avaliacoes;
create constraint trigger notas_av_minimo after insert or delete on public.notas_avaliacoes deferrable initially deferred for each row execute function public.notas_av_minimo();

create or replace function public.notas_lanc_regras() returns trigger language plpgsql security definer set search_path = public as $$
declare v numeric;
begin
  select valor into v from notas_avaliacoes where id = new.avaliacao_id;
  if new.nota > v then raise exception 'A nota (%) passa do valor da avaliação (%).', new.nota, v; end if;
  new.atualizado_em := now();
  return new;
end $$;
drop trigger if exists notas_lanc_regras on public.notas_lancamentos;
create trigger notas_lanc_regras before insert or update on public.notas_lancamentos for each row execute function public.notas_lanc_regras();

-- Recuperação trimestral (art. 142): só para quem não alcançou 60% do trimestre; registro até 60% do valor do trimestre
create or replace function public.notas_rec_regras() returns trigger language plpgsql security definer set search_path = public as $$
declare soma numeric; lim numeric := pontos_trimestre(new.trimestre) * 0.6;
begin
  if new.nota > lim then raise exception 'A recuperação trimestral vale no máximo % pontos (60%% do trimestre, Regimento art. 142).', lim; end if;
  select coalesce(sum(l.nota), 0) into soma from notas_lancamentos l join notas_avaliacoes a on a.id = l.avaliacao_id
   where a.turma_id = new.turma_id and a.componente_id = new.componente_id and a.ano_letivo = new.ano_letivo and a.trimestre = new.trimestre and l.aluno_id = new.aluno_id;
  if soma >= lim then raise exception 'O aluno já alcançou o mínimo do trimestre (% pontos); não há recuperação.', lim; end if;
  new.atualizado_em := now();
  return new;
end $$;
drop trigger if exists notas_rec_regras on public.notas_recuperacao;
create trigger notas_rec_regras before insert or update on public.notas_recuperacao for each row execute function public.notas_rec_regras();

-- Salva o conjunto de avaliações do trimestre numa só operação (3 a 6). Avaliação retirada apaga as notas dela.
create or replace function public.salvar_avaliacoes(p_turma uuid, p_comp uuid, p_ano int, p_tri int, p_lista jsonb) returns void language plpgsql security invoker set search_path = public as $$
declare x jsonb; i int := 0; ids uuid[] := '{}';
begin
  if jsonb_array_length(p_lista) < 3 then raise exception 'Crie no mínimo 3 avaliações (Regimento, art. 125, I).'; end if;
  if jsonb_array_length(p_lista) > 6 then raise exception 'Cada trimestre pode ter no máximo 6 avaliações.'; end if;
  for x in select * from jsonb_array_elements(p_lista) loop
    if x->>'id' is not null then ids := ids || (x->>'id')::uuid; end if;
  end loop;
  delete from notas_avaliacoes where turma_id = p_turma and componente_id = p_comp and ano_letivo = p_ano and trimestre = p_tri and not (id = any(ids));
  for x in select * from jsonb_array_elements(p_lista) loop
    i := i + 1;
    if x->>'id' is not null then
      update notas_avaliacoes set ordem = i, nome = x->>'nome', tipo = nullif(x->>'tipo', ''), data = nullif(x->>'data', '')::date, valor = (x->>'valor')::numeric
       where id = (x->>'id')::uuid and turma_id = p_turma and componente_id = p_comp;
    else
      insert into notas_avaliacoes (turma_id, componente_id, ano_letivo, trimestre, ordem, nome, tipo, data, valor, origem)
      values (p_turma, p_comp, p_ano, p_tri, i, x->>'nome', nullif(x->>'tipo', ''), nullif(x->>'data', '')::date, (x->>'valor')::numeric, coalesce(x->>'origem', 'manual'));
    end if;
  end loop;
end $$;
grant execute on function public.salvar_avaliacoes(uuid, uuid, int, int, jsonb) to authenticated;

-- RLS
alter table public.diario_aulas enable row level security;
alter table public.diario_faltas enable row level security;
alter table public.atestados enable row level security;
alter table public.notas_avaliacoes enable row level security;
alter table public.notas_lancamentos enable row level security;
alter table public.notas_recuperacao enable row level security;

create policy aulas_ler on public.diario_aulas for select to authenticated using (le_diario(turma_id));
create policy aulas_gerir on public.diario_aulas for all to authenticated using (escreve_diario(turma_id, componente_id)) with check (escreve_diario(turma_id, componente_id));
create policy faltas_ler on public.diario_faltas for select to authenticated using (exists (select 1 from diario_aulas a where a.id = aula_id and le_diario(a.turma_id)));
create policy faltas_gerir on public.diario_faltas for all to authenticated
  using (exists (select 1 from diario_aulas a where a.id = aula_id and escreve_diario(a.turma_id, a.componente_id)))
  with check (exists (select 1 from diario_aulas a join alunos al on al.id = aluno_id and al.turma_id = a.turma_id where a.id = aula_id and escreve_diario(a.turma_id, a.componente_id)));
-- Atestado é dado de saúde (LGPD art. 11): só quem atua no diário da turma
create policy atestados_ler on public.atestados for select to authenticated using (le_diario(turma_id));
create policy atestados_criar on public.atestados for insert to authenticated with check (le_diario(turma_id) and exists (select 1 from alunos a where a.id = aluno_id and a.turma_id = atestados.turma_id));
create policy atestados_apagar on public.atestados for delete to authenticated using (registrado_por = auth.uid() or gere_turma(turma_id));
create policy notas_av_ler on public.notas_avaliacoes for select to authenticated using (le_diario(turma_id));
create policy notas_av_gerir on public.notas_avaliacoes for all to authenticated using (escreve_diario(turma_id, componente_id)) with check (escreve_diario(turma_id, componente_id));
create policy notas_lanc_ler on public.notas_lancamentos for select to authenticated using (exists (select 1 from notas_avaliacoes a where a.id = avaliacao_id and le_diario(a.turma_id)));
create policy notas_lanc_gerir on public.notas_lancamentos for all to authenticated
  using (exists (select 1 from notas_avaliacoes a where a.id = avaliacao_id and escreve_diario(a.turma_id, a.componente_id)))
  with check (exists (select 1 from notas_avaliacoes a join alunos al on al.id = aluno_id and al.turma_id = a.turma_id where a.id = avaliacao_id and escreve_diario(a.turma_id, a.componente_id)));
create policy notas_rec_ler on public.notas_recuperacao for select to authenticated using (le_diario(turma_id));
create policy notas_rec_gerir on public.notas_recuperacao for all to authenticated using (escreve_diario(turma_id, componente_id)) with check (escreve_diario(turma_id, componente_id));

grant select, insert, update, delete on public.diario_aulas, public.diario_faltas, public.notas_avaliacoes, public.notas_lancamentos, public.notas_recuperacao to authenticated;
grant select, insert, delete on public.atestados to authenticated;
select 'ok';
