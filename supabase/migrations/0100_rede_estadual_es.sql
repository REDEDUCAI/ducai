-- Rede Estadual do Espírito Santo (pedido do usuário, 22/12/2026): uso na Conta Pessoal agora, pronta para ser ativada como rede no futuro.
-- A rede e o calendário 2027 já existem (0028 e 0033). Só acrescenta; não apaga nem altera dados de alunos, planos ou turmas.

-- 1) Brasão do Estado nos planos (modelo de Plano de Ensino enviado pelo usuário)
insert into public.redes (nome, uf, tipo) select 'Rede Estadual ES', 'ES', 'estadual' where not exists (select 1 from public.redes where tipo = 'estadual' and uf = 'ES');
update public.redes set logo = '/redes/espirito-santo.png' where tipo = 'estadual' and uf = 'ES' and logo is null;

-- 2) Superintendências Regionais de Educação e seus municípios (Edital SEDU nº 33/2022, Anexo I, conferido com o Edital ESESP nº 1/2023)
create table if not exists public.superintendencias (
  id uuid primary key default gen_random_uuid(),
  rede_id uuid not null references public.redes(id) on delete cascade,
  nome text not null, municipios text[] not null,
  unique (rede_id, nome));
alter table public.superintendencias enable row level security;
drop policy if exists superintendencias_ler on public.superintendencias;
create policy superintendencias_ler on public.superintendencias for select to authenticated using (true);
drop policy if exists superintendencias_admin on public.superintendencias;
create policy superintendencias_admin on public.superintendencias for all to authenticated using (public.eh_admin()) with check (public.eh_admin());
grant select, insert, update, delete on public.superintendencias to authenticated;

insert into public.superintendencias (rede_id, nome, municipios)
select r.id, s.nome, s.municipios from public.redes r, (values
  ('SRE Afonso Cláudio', array['Afonso Cláudio','Brejetuba','Conceição do Castelo','Domingos Martins','Laranja da Terra','Santa Maria de Jetibá','Venda Nova do Imigrante']),
  ('SRE Barra de São Francisco', array['Água Doce do Norte','Águia Branca','Barra de São Francisco','Ecoporanga','Mantenópolis']),
  ('SRE Cachoeiro de Itapemirim', array['Atílio Vivácqua','Cachoeiro de Itapemirim','Castelo','Iconha','Itapemirim','Jerônimo Monteiro','Marataízes','Mimoso do Sul','Muqui','Presidente Kennedy','Rio Novo do Sul','Vargem Alta']),
  ('SRE Carapina', array['Fundão','Santa Teresa','Serra','Vitória']),
  ('SRE Cariacica', array['Cariacica','Marechal Floriano','Santa Leopoldina','Viana']),
  ('SRE Colatina', array['Alto Rio Novo','Baixo Guandu','Colatina','Governador Lindenberg','Itaguaçu','Itarana','Marilândia','Pancas','São Domingos do Norte','São Roque do Canaã']),
  ('SRE Guaçuí', array['Alegre','Apiacá','Bom Jesus do Norte','Divino de São Lourenço','Dores do Rio Preto','Guaçuí','Ibatiba','Ibitirama','Irupi','Iúna','Muniz Freire','São José do Calçado']),
  ('SRE Linhares', array['Aracruz','Ibiraçu','João Neiva','Linhares','Rio Bananal','Sooretama']),
  ('SRE Nova Venécia', array['Boa Esperança','Montanha','Mucurici','Nova Venécia','Pinheiros','Ponto Belo','São Gabriel da Palha','Vila Pavão','Vila Valério']),
  ('SRE São Mateus', array['Conceição da Barra','Jaguaré','Pedro Canário','São Mateus']),
  ('SRE Vila Velha', array['Alfredo Chaves','Anchieta','Guarapari','Piúma','Vila Velha'])) s(nome, municipios)
where r.tipo = 'estadual' and r.uf = 'ES'
on conflict (rede_id, nome) do nothing;

-- 3) Disciplinas do Ensino Médio e da EJA (matrizes SEDU 2026, Guia das Organizações Curriculares).
-- fundamental = componentes do 1º ao 9º ano: é o que as telas e os avisos da rede municipal continuam usando.
alter table public.componentes add column if not exists fundamental boolean not null default false;
update public.componentes set fundamental = true where codigo in ('LP', 'MA', 'CI', 'HI', 'GE', 'EF', 'AR', 'LI');
insert into public.componentes (codigo, nome) values
  ('BI', 'Biologia'), ('FS', 'Física'), ('QU', 'Química'), ('FL', 'Filosofia'), ('SO', 'Sociologia'), ('ES', 'Língua Espanhola'), ('ER', 'Ensino Religioso'),
  ('XLP', 'Aprofundamento em Língua Portuguesa'), ('XLI', 'Aprofundamento em Língua Inglesa'), ('XES', 'Aprofundamento em Língua Espanhola'), ('XEF', 'Aprofundamento em Educação Física'), ('XAR', 'Aprofundamento em Arte'),
  ('XMA', 'Aprofundamento em Matemática'), ('XBI', 'Aprofundamento em Biologia'), ('XFS', 'Aprofundamento em Física'), ('XQU', 'Aprofundamento em Química'),
  ('XFL', 'Aprofundamento em Filosofia'), ('XGE', 'Aprofundamento em Geografia'), ('XHI', 'Aprofundamento em História'), ('XSO', 'Aprofundamento em Sociologia'),
  ('PV', 'Projeto de Vida'), ('EO', 'Estudo Orientado'), ('EL', 'Eletiva'), ('CD', 'Cultura Digital')
on conflict (codigo) do nothing;

-- 4) Turmas de EJA são semestrais
alter table public.turmas add column if not exists semestre int check (semestre in (1, 2));

-- 5) Questões também para o Médio (10 a 15) e a EJA (21 a 23 e 35 a 38): ver src/lib/ano.js
alter table public.questoes drop constraint if exists questoes_ano_check;
alter table public.questoes add constraint questoes_ano_check check (ano between 1 and 38);

-- 6) O aviso "Disciplinas sem professor" segue contando só os componentes do Fundamental
create or replace function public.inconsistencias(p_escola uuid, p_ano int) returns table (tipo text, quantidade int, onde text)
language sql stable security definer set search_path = public as $$
  select * from (
    select 'Turmas sem pedagogo supervisor (ninguém aprova os planos)' t, count(*)::int q, '/turmas' o from turmas t
     where t.escola_id = p_escola and t.ano_letivo = p_ano and t.dono_id is null and t.pedagogo_id is null
    union all
    select 'Turmas sem pedagogo orientador escolar', count(*)::int, '/turmas' from turmas t
     where t.escola_id = p_escola and t.ano_letivo = p_ano and t.dono_id is null and t.orientador_id is null
    union all
    select 'Disciplinas sem professor nas turmas', count(*)::int, '/turmas' from turmas t cross join componentes c
     where c.fundamental and t.escola_id = p_escola and t.ano_letivo = p_ano and t.dono_id is null
       and not exists (select 1 from vinculos v where v.turma_id = t.id and v.componente_id = c.id)
    union all
    select 'Turmas sem aluno cadastrado', count(*)::int, '/turmas' from turmas t
     where t.escola_id = p_escola and t.ano_letivo = p_ano and not exists (select 1 from alunos a where a.turma_id = t.id and a.ativo)
    union all
    select 'Turmas sem professor vinculado', count(*)::int, '/turmas' from turmas t
     where t.escola_id = p_escola and t.ano_letivo = p_ano and not exists (select 1 from vinculos v where v.turma_id = t.id)
    union all
    select 'Alunos sem data de nascimento (painel de distorção idade-série)', count(*)::int, '/alunos' from alunos a join turmas t on t.id = a.turma_id
     left join estudantes es on es.id = a.estudante_id
     where t.escola_id = p_escola and t.ano_letivo = p_ano and a.ativo and coalesce(es.data_nascimento, a.nascimento) is null
    union all
    select 'Alunos com o mesmo nome em duas turmas', count(*)::int, '/alunos' from (
      select upper(a.nome) from alunos a join turmas t on t.id = a.turma_id
       where t.escola_id = p_escola and t.ano_letivo = p_ano and a.ativo group by 1 having count(*) > 1) d
    union all
    select 'Alunos com laudo e sem PEI no ano', count(*)::int, '/educacao-especial' from alunos_laudos l join alunos a on a.id = l.aluno_id join turmas t on t.id = a.turma_id
     where t.escola_id = p_escola and t.ano_letivo = p_ano and a.ativo and not exists (select 1 from alunos_pei p where p.aluno_id = a.id and p.ano_letivo = p_ano)
    union all
    select 'Conselhos de classe não registrados (trimestre encerrado)', count(*)::int, '/conselho' from turmas t
      join trimestres tr on tr.rede_id = rede_da_turma(t.id) and tr.ano_letivo = p_ano and tr.fim < (now() at time zone 'America/Sao_Paulo')::date
     where t.escola_id = p_escola and t.ano_letivo = p_ano
       and not exists (select 1 from conselhos_classe c where c.turma_id = t.id and c.ano_letivo = p_ano and c.etapa = tr.numero)
  ) x where cuida_escola(p_escola) and x.q > 0
$$;
grant execute on function public.inconsistencias(uuid, int) to authenticated;
