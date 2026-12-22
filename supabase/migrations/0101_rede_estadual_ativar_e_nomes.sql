-- Ativação da rede estadual do ES (Ensino Médio), separada das redes municipais (pedido do usuário, 22/12/2026)
alter table public.componentes add column if not exists medio boolean not null default false;
update public.componentes set medio = true where codigo in ('LP','LI','EF','AR','BI','FS','QU','MA','FL','GE','HI','SO','ES','PV','EO','EL','CD') or codigo like 'X%';

insert into public.anos_letivos (rede_id, ano) select id, 2027 from public.redes where tipo = 'estadual' and uf = 'ES' on conflict do nothing;

-- Cargos da rede estadual: nomes genéricos, sem citar base legal (Regimento da SEDU ainda não conferido)
insert into public.cargos_modelo (tipo_rede, codigo, nome, setor, nivel, aprova_planos, ordem) values
 ('estadual', 'diretor', 'Diretor(a)', 'Direção', 'gestao', false, 1),
 ('estadual', 'pedagogo_supervisor', 'Pedagogo(a)', 'Equipe pedagógica', 'pedagogico', true, 3),
 ('estadual', 'coordenador_turno', 'Coordenador(a) escolar', 'Coordenação', 'coordenacao', false, 5),
 ('estadual', 'professor', 'Professor(a)', 'Docência', 'docente', false, 6),
 ('estadual', 'secretario', 'Secretário(a) escolar', 'Secretaria', 'secretaria', false, 8)
on conflict do nothing;

create or replace function public.migrar_turmas(p_escola uuid, p_ano int) returns int language plpgsql security definer set search_path = public as $$
declare t record; nova uuid; s int; n int := 0; rd uuid;
begin
  if not pode_virada(p_escola) then raise exception 'Só a secretaria escolar, a gestão da rede ou o administrador faz a virada do ano.'; end if;
  select rede_id into rd from escolas where id = p_escola;
  if not exists (select 1 from escola_anos where escola_id = p_escola and ano = p_ano - 1 and situacao = 'encerrado') then
    raise exception 'Encerre antes o ano letivo % da escola.', p_ano - 1; end if;
  if not exists (select 1 from anos_letivos where rede_id = rd and ano = p_ano and situacao = 'aberto') then
    raise exception 'A rede ainda não abriu o ano letivo % da rede (com os trimestres cadastrados).', p_ano; end if;
  if exists (select 1 from escola_anos where escola_id = p_escola and ano = p_ano and situacao = 'aberto') then
    raise exception 'As turmas de % já foram consolidadas e liberadas.', p_ano; end if;
  insert into escola_anos (escola_id, ano, situacao) values (p_escola, p_ano, 'preparacao') on conflict (escola_id, ano) do nothing;
  for t in select * from turmas where escola_id = p_escola and ano_letivo = p_ano - 1 and dono_id is null order by nome loop
    s := substring(coalesce(t.serie, t.nome) from '^\s*(\d+)')::int;
    -- Fundamental vai até o 9º ano; Médio até a 3ª série. EJA é semestral: a secretaria cria as turmas de cada etapa.
    continue when coalesce(t.serie, t.nome) ~* 'etapa|eja';
    continue when s is null or s >= case when coalesce(t.serie, t.nome) ~* 's[ée]rie' then 3 else 9 end;
    continue when exists (select 1 from turmas where origem_id = t.id);
    insert into turmas (escola_id, ano_letivo, nome, serie, turno, liberada, origem_id)
    values (p_escola, p_ano, regexp_replace(t.nome, '^\s*\d+', (s + 1)::text), regexp_replace(coalesce(t.serie, s || case when t.nome ~* 's[ée]rie' then 'ª série' else 'º ano' end), '^\s*\d+', (s + 1)::text), t.turno, false, t.id)
    returning id into nova;
    insert into alunos (turma_id, numero, nome, ativo, origem_id)
    select nova, a.numero, a.nome, true, a.id from alunos a where a.turma_id = t.id and a.ativo order by a.numero nulls last, a.nome;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.ativar_escola(p_rede uuid, p_inep text) returns uuid language plpgsql security definer set search_path = public as $$
declare e uuid; c record; r record;
begin
  if not (eh_admin() or eh_semed(p_rede, array['gestao'])) then raise exception 'Só o administrador ou a gestão da rede ativa escolas.'; end if;
  select * into r from redes where id = p_rede;
  -- Redes não se misturam: estadual só recebe escola estadual da UF; municipal só escola municipal do próprio município
  if r.tipo in ('estadual', 'municipal') and exists (select 1 from catalogo_escolas where inep = trim(p_inep)) and not exists (
    select 1 from catalogo_escolas k where k.inep = trim(p_inep) and k.uf = r.uf and k.dependencia = case r.tipo when 'estadual' then 'Estadual' else 'Municipal' end
      and (r.tipo = 'estadual' or lower(k.municipio) = lower(r.municipio))) then
    raise exception 'Esta escola não pertence à %.', r.nome; end if;
  select id into e from escolas where inep = trim(p_inep);
  if e is null then
    select * into c from catalogo_escolas where inep = trim(p_inep);
    if not found then raise exception 'INEP % não encontrado no catálogo do Censo Escolar.', p_inep; end if;
    insert into escolas (rede_id, nome, inep, municipio, uf, modo) values (p_rede, c.nome, c.inep, c.municipio, c.uf, 'institucional') returning id into e;
  else
    update escolas set rede_id = p_rede, modo = 'institucional' where id = e;
  end if;
  perform puxar_estrutura(e);
  return e;
end $$;

create or replace function public.painel_rede(p_rede uuid, p_ano int) returns table (escola_id uuid, escola text, alunos int, com_nascimento int, distorcao int, nota_baixa int, faltosos int)
language sql stable security definer set search_path = public as $$
  with esc as (select e.id, e.nome from escolas e where e.rede_id = p_rede and (eh_admin() or eh_semed(p_rede) or cuida_escola(e.id))),
  al as (
    select t.escola_id, a.id, coalesce(es.data_nascimento, a.nascimento) nasc, substring(coalesce(t.serie, t.nome) from '^\s*(\d+)')::int serie,
      case when coalesce(t.serie, t.nome) ~* 'etapa|eja' then 'eja' when coalesce(t.serie, t.nome) ~* 's[ée]rie' then 'medio' else 'fund' end tipo_serie
      from alunos a join turmas t on t.id = a.turma_id left join estudantes es on es.id = a.estudante_id
     where a.ativo and t.ano_letivo = p_ano and t.escola_id in (select id from esc)
  ),
  nt as (
    select distinct l.aluno_id from notas_avaliacoes av join notas_lancamentos l on l.avaliacao_id = av.id
      left join notas_paralela pa on pa.avaliacao_id = av.id and pa.aluno_id = l.aluno_id and not av.sem_paralela
     where av.ano_letivo = p_ano and av.turma_id in (select t.id from turmas t where t.escola_id in (select id from esc))
     group by l.aluno_id, av.turma_id, av.componente_id, av.trimestre
    having count(*) = (select count(*) from notas_avaliacoes x where x.turma_id = av.turma_id and x.componente_id = av.componente_id and x.ano_letivo = p_ano and x.trimestre = av.trimestre)
       and greatest(sum(greatest(l.nota, coalesce(pa.nota, 0))), coalesce((select r.nota from notas_recuperacao r where r.turma_id = av.turma_id and r.componente_id = av.componente_id and r.ano_letivo = p_ano and r.trimestre = av.trimestre and r.aluno_id = l.aluno_id), 0))
           < pontos_trimestre(av.trimestre, av.turma_id) * 0.6
  ),
  fr as (
    select a.id, sum(d.aulas) aulas, coalesce(sum(f.faltas), 0) faltas
      from al a join alunos x on x.id = a.id join diario_aulas d on d.turma_id = x.turma_id
      left join diario_faltas f on f.aula_id = d.id and f.aluno_id = a.id
     group by a.id
  )
  select e.id, e.nome,
         (select count(*) from al where al.escola_id = e.id)::int,
         (select count(*) from al where al.escola_id = e.id and nasc is not null)::int,
         (select count(*) from al where al.escola_id = e.id and nasc is not null and serie between 1 and case tipo_serie when 'medio' then 3 when 'fund' then 9 else 0 end
            and date_part('year', age(make_date(p_ano, 3, 31), nasc)) >= serie + case tipo_serie when 'medio' then 14 else 5 end + 2)::int,
         (select count(*) from al where al.escola_id = e.id and al.id in (select aluno_id from nt))::int,
         (select count(*) from al join fr on fr.id = al.id where al.escola_id = e.id and fr.aulas > 0 and (fr.aulas - fr.faltas)::numeric / fr.aulas < 0.75)::int
    from esc e order by e.nome
$$;

-- Aviso "Disciplinas sem professor": na série do Médio conta a formação comum; EJA fica fora
do $$
declare f record;
begin
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosrc like '%c.fundamental and%' loop
    execute replace(pg_get_functiondef(f.oid), 'c.fundamental and', '(case when t.serie ~* ''etapa|eja'' then false when t.serie ~* ''s[ée]rie'' then c.codigo in (''LP'',''LI'',''EF'',''AR'',''BI'',''FS'',''QU'',''MA'',''FL'',''GE'',''HI'',''SO'') else c.fundamental end) and');
  end loop;
end $$;

-- Nomes visíveis (pedido do usuário, 22/12/2026): não se usa "SEMED"; a rede municipal chama-se "Rede Municipal {cidade}".
-- Nomes internos (semed_membros, eh_semed) continuam.
update public.redes set nome = 'Rede Municipal ' || municipio || case when uf = 'ES' then '' else '/' || uf end
 where tipo = 'municipal' and coalesce(municipio, '') <> '';

update public.calendarios set fonte = replace(fonte, 'SEMED Guarapari', 'Rede Municipal Guarapari') where fonte like '%SEMED Guarapari%';

-- Mensagens de erro das funções e nome das redes criadas automaticamente
do $$
declare f record; d text;
begin
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
            and (p.prosrc like '%SEMED%' or p.prosrc like '%Rede Municipal de %') loop
    d := pg_get_functiondef(f.oid);
    d := replace(d, 'da SEMED', 'da rede');
    d := replace(d, 'SEMED', 'rede');
    d := replace(d, '''Rede Municipal de ''', '''Rede Municipal ''');
    execute d;
  end loop;
end $$;
