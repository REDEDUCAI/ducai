-- DUCAI 0059 (pedido do usuário, 18/12/2026): horário de aulas por turma; o plano semanal puxa as aulas de cada turma daqui.
create table if not exists public.horarios (
  turma_id uuid not null references public.turmas(id) on delete cascade,
  dia int not null check (dia between 1 and 6), -- 1 = segunda ... 6 = sábado
  aula int not null check (aula between 1 and 10),
  componente_id uuid not null references public.componentes(id),
  atualizado_em timestamptz not null default now(),
  primary key (turma_id, dia, aula)
);
alter table public.horarios enable row level security;
create policy horario_ler on public.horarios for select to authenticated using (le_diario(turma_id) or gere_turma(turma_id)
  or exists (select 1 from turmas t where t.id = turma_id and cuida_escola(t.escola_id)));
create policy horario_gerir on public.horarios for all to authenticated
  using (gere_turma(turma_id) or exists (select 1 from turmas t where t.id = turma_id and (cuida_escola(t.escola_id) or t.dono_id = auth.uid())))
  with check (gere_turma(turma_id) or exists (select 1 from turmas t where t.id = turma_id and (cuida_escola(t.escola_id) or t.dono_id = auth.uid())));
grant select, insert, update, delete on public.horarios to authenticated;
