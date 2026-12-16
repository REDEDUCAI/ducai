-- Calendário Escolar SEDU 2027 (Ensino Regular), base Portaria SEDU nº 293-R/2026; documento recebido do usuário em 16/12/2026
-- (calendário da EEEFM Angélica Paixão, SRE Vila Velha, e-docs 2026-NWP481). Aplicado à Rede Estadual ES e publicado a pedido do usuário.
do $$ declare r uuid; begin
  select id into r from redes where nome = 'Rede Estadual ES';
  insert into trimestres (rede_id, ano_letivo, numero, inicio, fim) values
    (r, 2027, 1, '2027-02-02', '2027-05-13'), (r, 2027, 2, '2027-05-17', '2027-09-03'), (r, 2027, 3, '2027-09-08', '2027-12-16')
  on conflict (rede_id, ano_letivo, numero) do update set inicio = excluded.inicio, fim = excluded.fim;
  delete from calendario_eventos where rede_id = r and ano_letivo = 2027;
  insert into calendario_eventos (rede_id, ano_letivo, inicio, fim, titulo, tipo) values
    (r,2027,'2027-01-01','2027-01-31','Férias docentes','ferias'),
    (r,2027,'2027-01-01','2027-01-01','Confraternização Universal','feriado'),
    (r,2027,'2027-02-01','2027-02-01','Jornada de Planejamento Pedagógico (1º trimestre)','planejamento'),
    (r,2027,'2027-02-02','2027-02-02','Primeiro dia letivo do 1º trimestre','marco'),
    (r,2027,'2027-02-02','2027-02-03','Acolhimento dos estudantes','marco'),
    (r,2027,'2027-02-08','2027-02-09','Carnaval','feriado'),
    (r,2027,'2027-02-10','2027-02-10','Cinzas','feriado'),
    (r,2027,'2027-02-16','2027-02-26','Avaliação Diagnóstica 2027 e Autoavaliação Socioemocional','avaliacao'),
    (r,2027,'2027-02-22','2027-02-26','Reclassificação (retidos em 2026 em até 3 componentes)','avaliacao'),
    (r,2027,'2027-03-23','2027-03-25','Formação dos Profissionais do Magistério (FPM, dia letivo; EF anos finais e EM diurno)','planejamento'),
    (r,2027,'2027-03-26','2027-03-26','Paixão de Cristo','feriado'),
    (r,2027,'2027-04-05','2027-04-05','Nossa Senhora da Penha','feriado'),
    (r,2027,'2027-04-13','2027-04-14','AMA, 1ª edição','avaliacao'),
    (r,2027,'2027-04-21','2027-04-21','Tiradentes','feriado'),
    (r,2027,'2027-05-01','2027-05-01','Dia do Trabalho','feriado'),
    (r,2027,'2027-05-10','2027-05-10','Conselho de Líderes','conselho'),
    (r,2027,'2027-05-11','2027-05-13','Conselho de Classe por Áreas de Conhecimento (1º trimestre)','conselho'),
    (r,2027,'2027-05-14','2027-05-14','Conselho de Classe Trimestral e JPP (1º trimestre)','conselho'),
    (r,2027,'2027-05-17','2027-05-21','Recuperação trimestral do 1º trimestre','recuperacao'),
    (r,2027,'2027-05-27','2027-05-27','Corpus Christi','feriado'),
    (r,2027,'2027-05-28','2027-05-28','Recesso escolar','recesso'),
    (r,2027,'2027-06-01','2027-06-03','Formação dos Profissionais do Magistério (FPM, dia letivo; EF anos finais e EM diurno)','planejamento'),
    (r,2027,'2027-07-12','2027-07-20','Férias docentes','ferias'),
    (r,2027,'2027-07-21','2027-07-23','Jornada de Planejamento Pedagógico (2º trimestre)','planejamento'),
    (r,2027,'2027-08-03','2027-08-04','AMA, 2ª edição','avaliacao'),
    (r,2027,'2027-08-30','2027-08-30','Conselho de Líderes','conselho'),
    (r,2027,'2027-08-31','2027-09-02','Conselho de Classe por Áreas de Conhecimento (2º trimestre)','conselho'),
    (r,2027,'2027-09-03','2027-09-03','Conselho de Classe Trimestral e JPP (2º trimestre)','conselho'),
    (r,2027,'2027-09-06','2027-09-06','Recesso escolar','recesso'),
    (r,2027,'2027-09-07','2027-09-07','Independência do Brasil','feriado'),
    (r,2027,'2027-09-08','2027-09-14','Recuperação trimestral do 2º trimestre','recuperacao'),
    (r,2027,'2027-09-21','2027-09-23','Formação dos Profissionais do Magistério (FPM, dia letivo; EF anos finais e EM diurno)','planejamento'),
    (r,2027,'2027-10-01','2027-10-14','Avaliação da Fluência em Leitura (2º ano do EF)','avaliacao'),
    (r,2027,'2027-10-05','2027-10-06','AMA, 3ª edição','avaliacao'),
    (r,2027,'2027-10-11','2027-10-11','Recesso escolar','recesso'),
    (r,2027,'2027-10-12','2027-10-12','Nossa Senhora Aparecida','feriado'),
    (r,2027,'2027-10-15','2027-10-15','Dia do Professor','feriado'),
    (r,2027,'2027-11-02','2027-11-02','Finados','feriado'),
    (r,2027,'2027-11-15','2027-11-15','Proclamação da República','feriado'),
    (r,2027,'2027-11-16','2027-12-03','PAEBES/PAEBES ALFA (2º, 5º e 9º ano do EF e 3ª série do EM)','avaliacao'),
    (r,2027,'2027-11-20','2027-11-20','Dia Nacional de Zumbi e da Consciência Negra','feriado'),
    (r,2027,'2027-12-08','2027-12-08','Feriado municipal (Guarapari: Nossa Senhora da Conceição; confira o do seu município)','feriado'),
    (r,2027,'2027-12-13','2027-12-13','Conselho de Líderes','conselho'),
    (r,2027,'2027-12-14','2027-12-16','Conselho de Classe por Áreas de Conhecimento (3º trimestre)','conselho'),
    (r,2027,'2027-12-16','2027-12-16','Último dia letivo do ano','marco'),
    (r,2027,'2027-12-17','2027-12-17','Conselho de Classe Trimestral (3º trimestre)','conselho'),
    (r,2027,'2027-12-20','2027-12-21','Recuperação final','recuperacao'),
    (r,2027,'2027-12-22','2027-12-22','Conselho de Classe Final e Divulgação dos Resultados Finais','conselho'),
    (r,2027,'2027-12-23','2027-12-23','Estudos Especiais de Recuperação (EER): prova e divulgação','recuperacao'),
    (r,2027,'2027-12-24','2027-12-24','Recesso escolar','recesso'),
    (r,2027,'2027-12-25','2027-12-25','Natal','feriado'),
    (r,2027,'2027-12-27','2027-12-31','Férias docentes','ferias');
  insert into calendarios (rede_id, ano_letivo, situacao, fonte, publicado_em, publicado_por)
  values (r, 2027, 'publicado', 'SEDU, Calendário Escolar Ensino Regular 2027 (Portaria SEDU nº 293-R/2026)', now(), (select id from perfis where papel = 'admin' limit 1))
  on conflict (rede_id, ano_letivo) do update set situacao = 'publicado', fonte = excluded.fonte, publicado_em = now(), publicado_por = excluded.publicado_por;
end $$;
select (select count(*) from calendario_eventos e join redes r on r.id = e.rede_id where r.nome = 'Rede Estadual ES') eventos,
  (select string_agg(numero || ': ' || inicio || ' a ' || fim, ' | ' order by numero) from trimestres t join redes r on r.id = t.rede_id where r.nome = 'Rede Estadual ES') tri;
