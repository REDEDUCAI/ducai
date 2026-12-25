-- DUCAI 0351 (regra do usuário, 25/12/2026: tudo interligado à aprendizagem da habilidade). Nas sessões "Conexões" (tri = 4),
-- o professor de outra disciplina da mesma turma lê os resultados, para a Aprendizagem dele. Só leitura; o código do aluno não é lido.
drop policy if exists expedicao_sessao_conexoes on public.expedicao_sessoes;
create policy expedicao_sessao_conexoes on public.expedicao_sessoes for select to authenticated
  using (tri = 4 and exists (select 1 from public.vinculos v where v.turma_id = expedicao_sessoes.turma_id and v.professor_id = auth.uid()));
drop policy if exists expedicao_participante_conexoes on public.expedicao_participantes;
create policy expedicao_participante_conexoes on public.expedicao_participantes for select to authenticated
  using (exists (select 1 from public.expedicao_sessoes s join public.vinculos v on v.turma_id = s.turma_id and v.professor_id = auth.uid() where s.id = sessao_id and s.tri = 4));
revoke select on public.expedicao_participantes from authenticated;
grant select (id, sessao_id, aluno_id, missoes, extras, pontos, entrou_em, visto_em, concluido_em) on public.expedicao_participantes to authenticated;
