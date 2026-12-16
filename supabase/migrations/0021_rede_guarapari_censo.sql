-- DUCAI 0021: Rede Guarapari com as escolas municipais em atividade do Censo Escolar 2024 (INEP, microdados)
-- Fonte: https://download.inep.gov.br/dados_abertos/microdados_censo_escolar_2024.zip
-- Filtro: CO_MUNICIPIO = 3202405 (Guarapari), TP_DEPENDENCIA = 3 (municipal), TP_SITUACAO_FUNCIONAMENTO = 1 (em atividade)
-- As linhas foram carregadas antes na tabela temporária censo_import (apagada no fim).
alter table public.escolas
  add column if not exists modo text not null default 'avulsa' check (modo in ('institucional', 'avulsa')),
  add column if not exists censo_ano int, add column if not exists censo jsonb,
  add column if not exists localizacao text, add column if not exists endereco text, add column if not exists bairro text,
  add column if not exists cep text, add column if not exists telefone text, add column if not exists etapas text[] not null default '{}',
  add column if not exists matriculas int, add column if not exists docentes int, add column if not exists turmas_censo int;

update public.redes set nome = 'Rede Guarapari' where municipio ilike 'guarapari';
update public.escolas set inep = '32073364' where nome ilike '%marinalva%' and inep is null;

with h as (select string_to_array(linha, ';') c from public.censo_import order by id limit 1),
d as (select string_to_array(linha, ';') v from public.censo_import where id > (select min(id) from public.censo_import)),
j as (select (select jsonb_object_agg(h.c[i], d.v[i]) from h, generate_subscripts(h.c, 1) i where coalesce(d.v[i], '') <> '') r from d)
insert into public.escolas (rede_id, nome, inep, modo, censo_ano, censo, localizacao, endereco, bairro, cep, telefone, etapas, matriculas, docentes, turmas_censo)
select (select id from public.redes where municipio ilike 'guarapari' order by criado_em limit 1),
  r->>'NO_ENTIDADE', r->>'CO_ENTIDADE', 'avulsa', (r->>'NU_ANO_CENSO')::int, r,
  case r->>'TP_LOCALIZACAO' when '1' then 'Urbana' when '2' then 'Rural' end,
  concat_ws(', ', r->>'DS_ENDERECO', r->>'NU_ENDERECO', r->>'DS_COMPLEMENTO'), r->>'NO_BAIRRO', r->>'CO_CEP',
  case when r ? 'NU_TELEFONE' then concat('(', r->>'NU_DDD', ') ', r->>'NU_TELEFONE') end,
  array_remove(array[case when r->>'IN_INF' = '1' then 'Educação Infantil' end, case when r->>'IN_FUND_AI' = '1' then 'Fundamental anos iniciais' end,
    case when r->>'IN_FUND_AF' = '1' then 'Fundamental anos finais' end, case when r->>'IN_EJA' = '1' then 'EJA' end, case when r->>'IN_ESP' = '1' then 'Educação Especial' end], null),
  (r->>'QT_MAT_BAS')::int, (r->>'QT_DOC_BAS')::int, (r->>'QT_TUR_BAS')::int
from j
on conflict (inep) do update set rede_id = excluded.rede_id, censo_ano = excluded.censo_ano, censo = excluded.censo, localizacao = excluded.localizacao,
  endereco = excluded.endereco, bairro = excluded.bairro, cep = excluded.cep, telefone = excluded.telefone, etapas = excluded.etapas,
  matriculas = excluded.matriculas, docentes = excluded.docentes, turmas_censo = excluded.turmas_censo;

update public.escolas set modo = 'institucional' where inep = '32073364';
drop table public.censo_import;

-- Escola avulsa: o professor usa a plataforma de forma autônoma (sem trimestre controlado pelo pedagogo)
create or replace function public.checar_edicao_trimestre(p_turma uuid, p_ano int, p_tri int) returns void
language plpgsql security definer set search_path = public as $$
declare esc uuid; tur text; est text; md text;
begin
  select t.escola_id, coalesce(t.turno, 'Matutino'), e.modo into esc, tur, md from turmas t join escolas e on e.id = t.escola_id where t.id = p_turma;
  if md = 'avulsa' then return; end if;
  select estado into est from estados_trimestre(esc, p_ano, tur) where numero = p_tri;
  if est is null or est = 'aguardando' then raise exception 'O %º trimestre ainda não foi aberto para o turno desta turma.', p_tri; end if;
  if est = 'fechado' then raise exception 'O %º trimestre está fechado: os planos ficam só para consulta e impressão.', p_tri; end if;
  if est = 'encerramento' and not (eh_admin() or eh_pedagogo_da(esc)) then raise exception 'O %º trimestre está em encerramento: só o pedagogo pode alterar.', p_tri; end if;
end $$;

select count(*) filter (where modo = 'avulsa') avulsas, count(*) filter (where modo = 'institucional') institucionais,
  count(*) filter (where censo is null) sem_censo, string_agg(nome, ' | ') filter (where censo is null or modo = 'institucional') detalhes from public.escolas;
