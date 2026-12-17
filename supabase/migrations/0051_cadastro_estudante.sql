-- DUCAI 0051 (pedido do usuário, 17/12/2026): matrícula completa pela secretaria escolar.
-- A secretaria preenche o cadastro do estudante e clica em "Efetivar matrícula": o sistema gera o registro (nº de matrícula)
-- e, na mesma tela, pede a turma para enturmar. O pedagógico não faz matrícula.
-- Na escola piloto, a inclusão de alunos pela turma (pedagogo) continua como está.
-- Dados pessoais de estudantes: LGPD (Lei 13.709/2018), arts. 11 e 14; acesso restrito à escola (RLS).

create table if not exists public.estudantes (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id),
  matricula text not null,
  nome text not null check (length(trim(nome)) >= 5),
  nome_social text,
  data_nascimento date not null,
  sexo text check (sexo in ('feminino', 'masculino')),
  cor_raca text check (cor_raca in ('branca', 'preta', 'parda', 'amarela', 'indigena', 'nao_declarada')),
  nacionalidade text not null default 'brasileira' check (nacionalidade in ('brasileira', 'brasileira_naturalizada', 'estrangeira')),
  pais_origem text,
  naturalidade_uf text, naturalidade_municipio text,
  cpf text, nis text, certidao_nascimento text,
  filiacao_1 text, filiacao_2 text,
  responsavel_nome text not null, responsavel_parentesco text not null, responsavel_cpf text,
  telefone_1 text not null, telefone_2 text, email text,
  cep text, logradouro text, numero text, complemento text, bairro text, municipio text, uf text,
  zona text check (zona in ('urbana', 'rural')),
  deficiencia boolean not null default false, deficiencia_tipos text[], laudo boolean,
  transporte_publico boolean not null default false,
  saude text, observacoes text,
  escola_anterior text,
  criado_por uuid references public.perfis(id) default auth.uid(),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create unique index if not exists estudantes_matricula on public.estudantes (escola_id, matricula);
alter table public.alunos add column if not exists estudante_id uuid references public.estudantes(id);

-- Nº de matrícula: ano + sequência de 5 dígitos na escola (ex.: 202700001)
create or replace function public.gerar_matricula() returns trigger language plpgsql security definer set search_path = public as $$
declare a text := extract(year from hoje_br())::text; n int;
begin
  if new.matricula is null or new.matricula = '' then
    perform pg_advisory_xact_lock(hashtext('matricula' || new.escola_id::text));
    select coalesce(max(substring(matricula from 5)::int), 0) + 1 into n from estudantes where escola_id = new.escola_id and matricula like a || '%';
    new.matricula := a || lpad(n::text, 5, '0');
  end if;
  return new;
end $$;
drop trigger if exists gerar_matricula on public.estudantes;
create trigger gerar_matricula before insert on public.estudantes for each row execute function public.gerar_matricula();

alter table public.estudantes enable row level security;
-- Leitura: secretaria, direção, pedagógico da escola, SEMED e administrador. Escrita: secretaria, SEMED gestão e administrador.
create policy estudantes_ler on public.estudantes for select to authenticated using (pode_virada(escola_id) or tem_nivel(escola_id, array['gestao', 'pedagogico']));
create policy estudantes_gravar on public.estudantes for insert to authenticated with check (pode_virada(escola_id));
create policy estudantes_editar on public.estudantes for update to authenticated using (pode_virada(escola_id)) with check (pode_virada(escola_id));
grant select, insert, update on public.estudantes to authenticated;

-- Matrícula só pela secretaria (o pedagógico não matricula)
create or replace function public.matricular_aluno(p_turma uuid, p_nome text) returns uuid language plpgsql security definer set search_path = public as $$
begin
  raise exception 'A matrícula agora é feita em Escola › Nova matrícula, com o cadastro completo do estudante.';
end $$;
-- Enturmar: liga o estudante matriculado a uma turma do ano. Turma consolidada: próximo nº da chamada; em organização: ordem alfabética.
create or replace function public.enturmar_estudante(p_estudante uuid, p_turma uuid) returns int language plpgsql security definer set search_path = public as $$
declare e record; t record; n int;
begin
  select * into e from estudantes where id = p_estudante;
  select * into t from turmas where id = p_turma and dono_id is null;
  if e.id is null or t.id is null then raise exception 'Estudante ou turma não encontrados.'; end if;
  if not pode_virada(t.escola_id) then raise exception 'Só a secretaria escolar faz a matrícula e a enturmação.'; end if;
  if t.escola_id <> e.escola_id then raise exception 'A turma precisa ser da escola onde o estudante foi matriculado.'; end if;
  if exists (select 1 from alunos a join turmas x on x.id = a.turma_id where a.estudante_id = p_estudante and a.ativo and x.ano_letivo = t.ano_letivo) then
    raise exception 'Este estudante já está enturmado em %. Para trocar de turma, use o remanejamento.', t.ano_letivo; end if;
  insert into alunos (turma_id, nome, numero, estudante_id)
  values (p_turma, coalesce(nullif(trim(e.nome_social), ''), e.nome), (select coalesce(max(numero), 0) + 1 from alunos where turma_id = p_turma), p_estudante);
  if not t.liberada then perform renumerar_turma(p_turma); end if;
  select numero into n from alunos where turma_id = p_turma and estudante_id = p_estudante and ativo;
  return n;
end $$;
grant execute on function public.enturmar_estudante(uuid, uuid) to authenticated;

-- Na virada, o aluno migrado leva o vínculo com o cadastro
create or replace function public.aluno_herda_estudante() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.origem_id is not null and new.estudante_id is null then select estudante_id into new.estudante_id from alunos where id = new.origem_id; end if;
  return new;
end $$;
drop trigger if exists aluno_herda_estudante on public.alunos;
create trigger aluno_herda_estudante before insert on public.alunos for each row execute function public.aluno_herda_estudante();
select 'ok';
