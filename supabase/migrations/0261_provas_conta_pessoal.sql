-- DUCAI 0261 (usuário, 22/12/2026): a Conta Pessoal não lista provas da rede (e vice-versa). Aditiva.
alter table public.provas add column if not exists pessoal boolean not null default false;
-- Cópias: pessoais quando a turma é própria do professor
update public.provas p set pessoal = true from public.turmas t where t.id = p.turma_id and t.dono_id is not null;
-- Provas montadas: pessoais se têm cópia em turma própria, ou se não têm cópia e o autor não tem escola da rede
update public.provas m set pessoal = true where m.turma_id is null and (
  exists (select 1 from public.provas c where c.modelo_id = m.id and c.pessoal)
  or (not exists (select 1 from public.provas c where c.modelo_id = m.id)
      and exists (select 1 from public.perfis f where f.id = m.criado_por and f.escola_id is null)));
select 'ok' as resultado;
