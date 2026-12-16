-- Datas locais no calendário da rede (decisão do usuário, 16/12/2026): rede estadual preserva as datas do município
alter table public.calendario_eventos add column if not exists municipio text;
update public.calendario_eventos e set municipio = 'Guarapari', titulo = 'Feriado municipal (Nossa Senhora da Conceição)'
  from public.redes r where r.id = e.rede_id and r.nome = 'Rede Estadual ES' and e.inicio = '2027-12-08';
