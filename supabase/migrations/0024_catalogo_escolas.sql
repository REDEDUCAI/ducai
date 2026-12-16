-- DUCAI 0024: catálogo nacional de escolas públicas (estaduais e municipais) em atividade
-- Fonte: Censo Escolar 2024 (INEP, microdados): TP_DEPENDENCIA 2 (estadual) e 3 (municipal), TP_SITUACAO_FUNCIONAMENTO 1
create table if not exists public.catalogo_escolas (
  inep text primary key,
  nome text not null,
  uf text not null,
  municipio text not null,
  co_municipio text,
  dependencia text not null check (dependencia in ('Estadual', 'Municipal')),
  localizacao text,
  censo_ano int not null default 2024);
create index if not exists catalogo_uf_mun on public.catalogo_escolas (uf, municipio, dependencia);
alter table public.catalogo_escolas enable row level security;
create policy catalogo_ler on public.catalogo_escolas for select to anon, authenticated using (true);
grant select on public.catalogo_escolas to anon, authenticated;
-- temporário: só durante a carga (removido na 0025)
create policy catalogo_carga on public.catalogo_escolas for insert to anon with check (true);
grant insert on public.catalogo_escolas to anon;
