-- Escola fictícia no lugar do Censo Escolar (carregado à mão no banco real, ver 0021)
create table public.censo_import(id serial primary key, linha text);
insert into public.censo_import(linha) values ('NO_ENTIDADE;CO_ENTIDADE;NU_ANO_CENSO;NO_MUNICIPIO;SG_UF;IN_FUND_AF'),('EMEF OUTRA ESCOLA;32000001;2024;Guarapari;ES;1');
