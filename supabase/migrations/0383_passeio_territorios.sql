-- DUCAI 0383: Passeio Capixaba ganha as trilhas dos Quilombos (tri = 8) e das Montanhas (tri = 9). Não apaga nada.
alter table public.feira_sessoes drop constraint if exists feira_sessoes_tri_check;
alter table public.feira_sessoes add constraint feira_sessoes_tri_check check (tri between 1 and case jogo when 'brasil' then 6 when 'tipos' then 5 when 'roteiro' then 4 when 'passeio' then 9 else 3 end);
