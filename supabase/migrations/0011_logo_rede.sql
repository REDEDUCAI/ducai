-- Logo da rede (prefeitura) no topo dos documentos. Aceita caminho do site ou imagem em data URL.
alter table public.redes add column if not exists logo text;
update public.redes set logo = '/redes/guarapari.png' where municipio = 'Guarapari' and logo is null;
