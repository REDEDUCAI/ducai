-- DUCAI 0008: fluxo de aprovação do plano trimestral pelo pedagogo.
alter table public.planos_trimestrais drop constraint if exists planos_trimestrais_status_check;
alter table public.planos_trimestrais add constraint planos_trimestrais_status_check check (status in ('rascunho','enviado','aprovado','devolvido'));
alter table public.planos_trimestrais
  add column if not exists enviado_em timestamptz,
  add column if not exists aprovado_em timestamptz,
  add column if not exists aprovado_por uuid references public.perfis(id),
  add column if not exists devolvido_em timestamptz;

-- Professor não edita plano aprovado e não pode aprovar o próprio plano
drop policy pt_editar on public.planos_trimestrais;
create policy pt_editar on public.planos_trimestrais for update to authenticated
  using ((professor_id = auth.uid() and status <> 'aprovado') or public.gere_turma(turma_id))
  with check ((professor_id = auth.uid() and status in ('rascunho','enviado')) or public.gere_turma(turma_id));
