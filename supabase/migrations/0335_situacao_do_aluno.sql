-- Situação do aluno com data (transferido, desistente, avançado) e matrícula feita depois da turma em uso.
alter table alunos add column if not exists situacao text check (situacao in ('transferido', 'desistente', 'avancado'));
alter table alunos add column if not exists situacao_em date;
alter table alunos add column if not exists matriculado_em date;

create or replace function hoje_da_turma(p_turma uuid) returns date language sql stable security definer set search_path = public as $$
  select coalesce((select data_simulada from turmas where id = p_turma), (now() at time zone 'America/Sao_Paulo')::date)
$$;

-- Quem entra com a turma liberada e as aulas começadas vai para o fim da chamada, com a data.
create or replace function aluno_entrada() returns trigger language plpgsql security definer set search_path = public as $$
declare t turmas; ini date; h date;
begin
  if tg_op = 'UPDATE' and new.turma_id = old.turma_id then return new; end if;
  select * into t from turmas where id = new.turma_id;
  if t.dono_id is not null or not t.liberada then return new; end if;
  select x.inicio into ini from trimestres x join escolas e on e.rede_id = x.rede_id
   where e.id = t.escola_id and x.ano_letivo = t.ano_letivo and x.numero = 1;
  h := hoje_da_turma(t.id);
  if ini is null or h <= ini then return new; end if;
  new.matriculado_em := h;
  select coalesce(max(numero), 0) + 1 into new.numero from alunos where turma_id = new.turma_id and id <> new.id;
  return new;
end $$;
drop trigger if exists aluno_entrada on alunos;
create trigger aluno_entrada before insert or update of turma_id on alunos for each row execute function aluno_entrada();

-- Ordem alfabética na lista inicial; quem entrou depois fica no fim. Quem saiu continua na chamada.
create or replace function renumerar_turma(p_turma uuid) returns void language sql security definer set search_path = public as $$
  update alunos a set numero = o.n from (
    select id, row_number() over (order by matriculado_em nulls first, translate(lower(nome), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), nome) n
      from alunos where turma_id = p_turma and (ativo or situacao is not null)) o
   where a.id = o.id
$$;

create or replace function aluno_um_ativo() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from alunos x join turmas t on t.id = x.turma_id, turmas o
             where x.origem_id = new.id and x.ativo and o.id = new.turma_id and t.ano_letivo = o.ano_letivo) then
    raise exception 'Este aluno foi transferido ou avançado e está ativo em outra turma.';
  end if;
  new.situacao := null;
  new.situacao_em := null;
  return new;
end $$;

-- Data do fato: hoje ou anterior.
create or replace function data_do_fato(p_turma uuid, p_data date) returns date language plpgsql stable security definer set search_path = public as $$
declare h date := hoje_da_turma(p_turma);
begin
  if coalesce(p_data, h) > h then raise exception 'A data não pode ser futura.'; end if;
  return coalesce(p_data, h);
end $$;

create or replace function marcar_desistente(p_aluno uuid, p_data date default null) returns void language plpgsql security definer set search_path = public as $$
declare a alunos; t turmas;
begin
  select * into a from alunos where id = p_aluno for update;
  select * into t from turmas where id = a.turma_id and dono_id is null;
  if a.id is null or t.id is null then raise exception 'Aluno não encontrado.'; end if;
  if not pode_virada(t.escola_id) then raise exception 'Só a secretaria escolar registra a desistência.'; end if;
  if not a.ativo then raise exception 'Este aluno está inativo nesta turma.'; end if;
  update alunos set ativo = false, situacao = 'desistente', situacao_em = data_do_fato(t.id, p_data) where id = a.id;
end $$;

-- Cria o registro do aluno na turma nova, ligado ao anterior (usado na transferência e no avanço).
create or replace function levar_aluno(a alunos, d turmas, p_est uuid, p_situacao text, p_data date) returns uuid language plpgsql security definer set search_path = public as $$
declare novo uuid;
begin
  update alunos set ativo = false, situacao = p_situacao, situacao_em = p_data where id = a.id;
  insert into alunos (turma_id, nome, numero, nascimento, matricula_sge, origem_id, estudante_id)
  values (d.id, a.nome, (select coalesce(max(numero), 0) + 1 from alunos where turma_id = d.id), a.nascimento, a.matricula_sge, a.id, p_est)
  returning id into novo;
  insert into alunos_laudos select (jsonb_populate_record(l, jsonb_build_object('aluno_id', novo))).* from alunos_laudos l where l.aluno_id = a.id;
  insert into alunos_pei select (jsonb_populate_record(p, jsonb_build_object('aluno_id', novo))).* from alunos_pei p where p.aluno_id = a.id;
  return novo;
end $$;

drop function if exists transferir_aluno(uuid, uuid);
create or replace function transferir_aluno(p_aluno uuid, p_turma uuid, p_data date default null) returns void language plpgsql security definer set search_path = public as $$
declare a alunos; o turmas; d turmas; est uuid;
begin
  select * into a from alunos where id = p_aluno for update;
  select * into o from turmas where id = a.turma_id and dono_id is null;
  if a.id is null or o.id is null then raise exception 'Aluno não encontrado.'; end if;
  if not pode_virada(o.escola_id) then raise exception 'Só a secretaria escolar transfere alunos.'; end if;
  if not a.ativo then raise exception 'Este aluno está inativo nesta turma.'; end if;
  if not exists (select 1 from turmas_para_transferir(p_aluno) x where x.turma_id = p_turma) then
    raise exception 'Escolha uma turma da mesma série em outra escola da rede.'; end if;
  select * into d from turmas where id = p_turma;
  if a.estudante_id is not null then
    with recursive c(id) as (select a.id union select x.origem_id from alunos x join c on c.id = x.id where x.origem_id is not null)
    select x.estudante_id into est from c join alunos x on x.id = c.id join estudantes e on e.id = x.estudante_id
     where e.escola_id = d.escola_id limit 1;
    if est is null then
      est := gen_random_uuid();
      insert into estudantes select (jsonb_populate_record(e, jsonb_build_object('id', est, 'escola_id', d.escola_id, 'matricula', null, 'criado_em', now()))).*
        from estudantes e where e.id = a.estudante_id;
    end if;
  end if;
  perform levar_aluno(a, d, est, 'transferido', data_do_fato(o.id, p_data));
end $$;

-- Avanço (Regimento Comum, arts. 182 e 183): um por ano, até o fim do 1º trimestre, para a série seguinte; o 9º ano não avança.
create or replace function turmas_para_avancar(p_aluno uuid)
returns table (turma_id uuid, turma text, turno text) language sql stable security definer set search_path = public as $$
  select d.id, d.nome, d.turno
  from alunos a join turmas o on o.id = a.turma_id
  join turmas d on d.escola_id = o.escola_id and d.dono_id is null and d.ano_letivo = o.ano_letivo
  where a.id = p_aluno and o.dono_id is null and pode_virada(o.escola_id)
    and coalesce(o.serie, '') !~* 'etapa|eja|s[ée]rie' and coalesce(d.serie, '') !~* 'etapa|eja|s[ée]rie'
    and substring(o.serie from '^\s*(\d+)')::int < 9
    and substring(d.serie from '^\s*(\d+)')::int = substring(o.serie from '^\s*(\d+)')::int + 1
  order by d.nome
$$;

create or replace function avancar_aluno(p_aluno uuid, p_turma uuid, p_data date default null, p_notas jsonb default '[]') returns void language plpgsql security definer set search_path = public as $$
declare a alunos; o turmas; d turmas; dt date; fim date; novo uuid;
begin
  select * into a from alunos where id = p_aluno for update;
  select * into o from turmas where id = a.turma_id and dono_id is null;
  if a.id is null or o.id is null then raise exception 'Aluno não encontrado.'; end if;
  if not pode_virada(o.escola_id) then raise exception 'Só a secretaria escolar registra o avanço.'; end if;
  if not a.ativo then raise exception 'Este aluno está inativo nesta turma.'; end if;
  if not exists (select 1 from turmas_para_avancar(p_aluno) x where x.turma_id = p_turma) then
    raise exception 'Escolha uma turma da série seguinte nesta escola.'; end if;
  select * into d from turmas where id = p_turma;
  dt := data_do_fato(o.id, p_data);
  select x.fim into fim from trimestres x join escolas e on e.rede_id = x.rede_id
   where e.id = o.escola_id and x.ano_letivo = o.ano_letivo and x.numero = 1;
  if fim is not null and dt > fim then raise exception 'O avanço só pode acontecer até o fim do 1º trimestre (Regimento, art. 182).'; end if;
  if exists (with recursive c(id) as (select a.id union select x.origem_id from alunos x join c on c.id = x.id where x.origem_id is not null)
             select 1 from c join alunos x on x.id = c.id join turmas t on t.id = x.turma_id where x.situacao = 'avancado' and t.ano_letivo = o.ano_letivo) then
    raise exception 'Este aluno já avançou neste ano (Regimento, art. 182).'; end if;
  novo := levar_aluno(a, d, a.estudante_id, 'avancado', dt);
  insert into notas_iniciais (turma_id, componente_id, ano_letivo, trimestre, aluno_id, nota, faltas)
  select d.id, n.componente_id, d.ano_letivo, n.trimestre, novo, n.nota, coalesce(n.faltas, 0)
    from jsonb_to_recordset(p_notas) n(componente_id uuid, trimestre int, nota numeric, faltas int);
end $$;

revoke all on function levar_aluno(alunos, turmas, uuid, text, date), hoje_da_turma(uuid), data_do_fato(uuid, date) from public, anon, authenticated;
revoke all on function marcar_desistente(uuid, date), transferir_aluno(uuid, uuid, date), turmas_para_avancar(uuid), avancar_aluno(uuid, uuid, date, jsonb) from public, anon;
grant execute on function marcar_desistente(uuid, date), transferir_aluno(uuid, uuid, date), turmas_para_avancar(uuid), avancar_aluno(uuid, uuid, date, jsonb) to authenticated;
