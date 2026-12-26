-- DUCAI 0382: as Praias passam a ter cinco trilhas por região (tri 3 a 7 no passeio). Não apaga nada.
alter table public.feira_sessoes drop constraint if exists feira_sessoes_tri_check;
alter table public.feira_sessoes add constraint feira_sessoes_tri_check check (tri between 1 and case jogo when 'brasil' then 6 when 'tipos' then 5 when 'roteiro' then 4 when 'passeio' then 7 else 3 end);
