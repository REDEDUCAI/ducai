-- DUCAI 0099: Ideb por escola (dado público do INEP), edições de 2017, 2019, 2021, 2023 e 2025, nessa ordem em cada lista
-- Fonte: planilhas "divulgacao_<etapa>_escolas_2025" em gov.br/inep › Ideb › Resultados. Nulo = o INEP não divulgou resultado.
-- A carga é feita uma vez, à parte (política temporária, removida em seguida). O Paebes por escola não é publicado pela SEDU.
create table public.ideb_escolas (
  inep text primary key,
  iniciais numeric(3,1)[],
  finais numeric(3,1)[],
  medio numeric(3,1)[]);
alter table public.ideb_escolas enable row level security;
create policy ideb_ler on public.ideb_escolas for select to authenticated using (true);
grant select on public.ideb_escolas to authenticated;
