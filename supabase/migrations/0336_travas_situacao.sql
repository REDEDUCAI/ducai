-- Correções do teste de 25/12: reativação após várias mudanças, data do fato no ano letivo
-- e travas de reclassificação e reposicionamento, ligadas por rede (redes.movimento).

-- Reativar: olha toda a cadeia de matrículas do aluno (A > B > C), não só a turma seguinte
create or replace function aluno_um_ativo() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (
    with recursive acima(id, origem_id) as (
      select new.id, new.origem_id
      union select x.id, x.origem_id from alunos x join acima on x.id = acima.origem_id
    ), familia(id) as (
      select id from acima where origem_id is null
      union select x.id from alunos x join familia on x.origem_id = familia.id
    )
    select 1 from familia f join alunos x on x.id = f.id join turmas t on t.id = x.turma_id, turmas o
     where x.id <> new.id and x.ativo and o.id = new.turma_id and t.ano_letivo = o.ano_letivo) then
    raise exception 'Este aluno foi transferido ou avançado e está ativo em outra turma.';
  end if;
  new.situacao := null;
  new.situacao_em := null;
  return new;
end $$;

-- Data do fato: dentro do ano letivo (antes de o ano começar, só o dia de hoje) e nunca futura
create or replace function data_do_fato(p_turma uuid, p_data date) returns date language plpgsql stable security definer set search_path = public as $$
declare h date := hoje_da_turma(p_turma); ano int; d date;
begin
  select ano_letivo into ano from turmas where id = p_turma;
  -- sem data informada: hoje ou, se o ano já acabou, 31/12 do ano letivo
  d := coalesce(p_data, least(h, make_date(ano, 12, 31)));
  if d > h then raise exception 'A data não pode ser futura.'; end if;
  if d < least(make_date(ano, 1, 1), h) or d > make_date(ano, 12, 31) then
    raise exception 'A data precisa estar dentro do ano letivo de %.', ano; end if;
  return d;
end $$;

-- Guarapari: arts. 179 (reclassificação só de transferido) e 184 (atraso de 2 anos ou mais)
update redes set movimento = jsonb_set(jsonb_set(movimento,
    '{reclassificado}', coalesce(movimento -> 'reclassificado', '{}') || '{"so_transferido": true}'),
    '{reposicionado}', coalesce(movimento -> 'reposicionado', '{}') || '{"atraso_minimo": 2}')
 where tipo = 'municipal' and municipio ilike 'guarapari' and movimento is not null;

-- Confere as travas da rede no momento em que a matrícula recebe a marca
create or replace function travas_de_entrada() returns trigger language plpgsql security definer set search_path = public as $$
declare a alunos; t turmas; m jsonb; nasc date; serie int; minimo int;
begin
  -- a marca é gravada na turma nova; a conferência usa a matrícula de origem
  select * into a from alunos where id = coalesce(new.origem_id, new.id);
  if a.id is null then a := new; end if;
  select * into t from turmas where id = a.turma_id and dono_id is null;
  if t.id is null then return new; end if;
  select r.movimento -> new.entrada_como into m from escolas e join redes r on r.id = e.rede_id where e.id = t.escola_id;

  if new.entrada_como = 'reclassificado' and coalesce((m ->> 'so_transferido')::boolean, false) and not exists (
    with recursive c(id) as (select a.id union select x.origem_id from alunos x join c on c.id = x.id where x.origem_id is not null)
    select 1 from c join alunos x on x.id = c.id left join estudantes e on e.id = x.estudante_id
     where x.situacao = 'transferido' or nullif(trim(e.escola_anterior), '') is not null) then
    raise exception 'Pelo regimento da rede, a reclassificação é só para aluno que veio por transferência. Preencha a escola anterior no cadastro do aluno.';
  end if;

  minimo := (m ->> 'atraso_minimo')::int;
  if new.entrada_como = 'reposicionado' and minimo is not null then
    nasc := coalesce(a.nascimento, (select data_nascimento from estudantes where id = a.estudante_id));
    if nasc is null then raise exception 'Preencha a data de nascimento do aluno: o regimento exige atraso de % anos ou mais.', minimo; end if;
    -- idade esperada em 31/03: 1º ano do fundamental, 6 anos; 1ª série do médio, 15 anos
    serie := substring(t.serie from '^\s*(\d+)')::int;
    if extract(year from age(make_date(t.ano_letivo, 3, 31), nasc))::int - (serie + case when t.serie ~* 's[ée]rie' then 14 else 5 end) < minimo then
      raise exception 'Pelo regimento da rede, o reposicionamento é só para aluno com atraso de % anos ou mais na idade em relação ao ano.', minimo;
    end if;
  end if;
  return new;
end $$;
revoke execute on function travas_de_entrada() from public, anon, authenticated;
drop trigger if exists travas_de_entrada on alunos;
create trigger travas_de_entrada before update of entrada_como on alunos for each row
  when (new.entrada_como in ('reclassificado', 'reposicionado')) execute function travas_de_entrada();
