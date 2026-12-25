-- DUCAI 0350 (pedido do usuário, 25/12/2026): Expedição, conjunto "Conexões" (tri = 4) com habilidades de outras disciplinas ligadas a mapas.
alter table public.expedicao_sessoes drop constraint if exists expedicao_sessoes_tri_check;
alter table public.expedicao_sessoes add constraint expedicao_sessoes_tri_check check (tri between 1 and 4);
