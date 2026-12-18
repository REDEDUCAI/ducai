-- DUCAI 0060 (pedido do usuário, 18/12/2026): horário em formato de planner, 4 aulas de 60 minutos, segunda a sexta,
-- dois grupos de intervalo (cada turma usa um). Só a secretaria escolar e o pedagogo supervisor da turma montam o horário.
create table if not exists public.horario_config (
  escola_id uuid primary key references public.escolas(id) on delete cascade,
  grupos jsonb not null default '[
    {"nome": "Intervalo 1", "intervalo": "09:00 às 09:20", "aulas": ["07:00 às 08:00", "08:00 às 09:00", "09:20 às 10:20", "10:20 às 11:20"]},
    {"nome": "Intervalo 2", "intervalo": "09:30 às 09:50", "aulas": ["07:00 às 08:00", "08:00 às 09:00", "09:00 às 09:30 e 09:50 às 10:20", "10:20 às 11:20"]}
  ]',
  atualizado_em timestamptz not null default now()
);
alter table public.horario_config enable row level security;
create policy hc_ler on public.horario_config for select to authenticated using (pertence_escola(escola_id));
create policy hc_gerir on public.horario_config for all to authenticated
  using (eh_admin() or tem_nivel(escola_id, array['secretaria']) or eh_pedagogo_da(escola_id))
  with check (eh_admin() or tem_nivel(escola_id, array['secretaria']) or eh_pedagogo_da(escola_id));
grant select, insert, update, delete on public.horario_config to authenticated;

alter table public.turmas add column if not exists intervalo int not null default 1 check (intervalo between 1 and 4);

create or replace function public.monta_horario(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select eh_admin() or exists (select 1 from turmas t where t.id = p_turma
    and (t.pedagogo_id = auth.uid() or t.dono_id = auth.uid() or tem_nivel(t.escola_id, array['secretaria'])))
$$;
grant execute on function public.monta_horario(uuid) to authenticated;

drop policy if exists horario_gerir on public.horarios;
create policy horario_gerir on public.horarios for all to authenticated using (monta_horario(turma_id)) with check (monta_horario(turma_id));

create or replace function public.definir_intervalo_turma(p_turma uuid, p_grupo int) returns void language plpgsql security definer set search_path = public as $$
begin
  if not monta_horario(p_turma) then raise exception 'Só a secretaria escolar ou o pedagogo supervisor da turma monta o horário.'; end if;
  update turmas set intervalo = p_grupo where id = p_turma;
end $$;
grant execute on function public.definir_intervalo_turma(uuid, int) to authenticated;
