-- NOA (rede de Guarapari, definição do usuário 21/12/2026): avaliação depois do conselho de classe final,
-- para quem ficou abaixo de 60 pontos no ano em até 2 disciplinas; vale 100; a nota maior substitui a anual; aprova com 60.
create table if not exists public.notas_noa (
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  ano_letivo int not null,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  nota numeric(5,2) not null check (nota between 0 and 100),
  data date, conteudos text,
  atualizado_em timestamptz not null default now(),
  primary key (turma_id, componente_id, ano_letivo, aluno_id)
);
alter table public.notas_noa enable row level security;
drop policy if exists noa_ler on public.notas_noa;
create policy noa_ler on public.notas_noa for select to authenticated using (le_diario(turma_id));
drop policy if exists noa_gerir on public.notas_noa;
create policy noa_gerir on public.notas_noa for all to authenticated using (escreve_diario(turma_id, componente_id)) with check (escreve_diario(turma_id, componente_id));
grant select, insert, update, delete on public.notas_noa to authenticated;
drop trigger if exists trava_ano on public.notas_noa;
create trigger trava_ano before insert or update or delete on public.notas_noa for each row execute function public.trava_ano('turma_id');
