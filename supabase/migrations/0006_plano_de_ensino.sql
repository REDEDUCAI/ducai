-- DUCAI 0006: campos do modelo de Plano de Ensino e administrador pode montar planos.
alter table public.planos_trimestrais
  add column if not exists carga_horaria text,
  add column if not exists estrategias jsonb not null default '{}',
  add column if not exists temas_integradores text,
  add column if not exists interdisciplinaridade text,
  add column if not exists nivelamento text,
  add column if not exists recursos_tecnologicos text[] not null default '{}',
  add column if not exists metodologias_ativas text[] not null default '{}',
  add column if not exists referencias_professor text,
  add column if not exists referencias_estudante text;

drop policy pt_criar on public.planos_trimestrais;
create policy pt_criar on public.planos_trimestrais for insert to authenticated
  with check (professor_id = auth.uid() and (public.leciona(turma_id, componente_id) or public.eh_admin()));
drop policy ps_criar on public.planos_semanais;
create policy ps_criar on public.planos_semanais for insert to authenticated
  with check (professor_id = auth.uid() and (public.leciona(turma_id, componente_id) or public.eh_admin()));
drop policy pt_apagar on public.planos_trimestrais;
create policy pt_apagar on public.planos_trimestrais for delete to authenticated using ((professor_id = auth.uid() and status = 'rascunho') or public.eh_admin());
drop policy ps_apagar on public.planos_semanais;
create policy ps_apagar on public.planos_semanais for delete to authenticated using ((professor_id = auth.uid() and status = 'rascunho') or public.eh_admin());
