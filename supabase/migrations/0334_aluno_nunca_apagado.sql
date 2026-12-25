-- O cadastro do aluno da rede nunca é apagado: ele só fica inativo. Transferência dentro da rede leva o histórico.
create or replace function aluno_nunca_apagado() returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Turma da Conta Pessoal (dono_id) continua livre. A turma da rede com alunos já é travada pela 0333.
  if tg_table_name = 'estudantes' or exists (select 1 from turmas where id = old.turma_id and dono_id is null) then
    raise exception 'O cadastro do aluno nunca é apagado. Use "Inativar" ou "Transferir".';
  end if;
  return old;
end $$;
drop trigger if exists aluno_nunca_apagado on alunos;
create trigger aluno_nunca_apagado before delete on alunos for each row execute function aluno_nunca_apagado();
drop trigger if exists aluno_nunca_apagado on estudantes;
create trigger aluno_nunca_apagado before delete on estudantes for each row execute function aluno_nunca_apagado();

-- Quem foi transferido não pode ficar ativo em duas escolas.
create or replace function aluno_um_ativo() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from alunos x join turmas t on t.id = x.turma_id, turmas o
             where x.origem_id = new.id and x.ativo and o.id = new.turma_id and t.escola_id <> o.escola_id) then
    raise exception 'Este aluno foi transferido e está ativo em outra escola.';
  end if;
  return new;
end $$;
drop trigger if exists aluno_um_ativo on alunos;
create trigger aluno_um_ativo before update of ativo on alunos for each row when (new.ativo and not old.ativo) execute function aluno_um_ativo();

-- Turmas que podem receber o aluno: outras escolas da mesma rede, mesmo ano e mesma série.
create or replace function turmas_para_transferir(p_aluno uuid)
returns table (turma_id uuid, escola text, turma text, turno text) language sql stable security definer set search_path = public as $$
  select d.id, ed.nome, d.nome, d.turno
  from alunos a join turmas o on o.id = a.turma_id join escolas eo on eo.id = o.escola_id
  join escolas ed on ed.rede_id = eo.rede_id and ed.id <> eo.id
  join turmas d on d.escola_id = ed.id and d.dono_id is null and d.ano_letivo = o.ano_letivo and d.serie = o.serie
  where a.id = p_aluno and o.dono_id is null and pode_virada(o.escola_id)
  order by ed.nome, d.nome
$$;

create or replace function transferir_aluno(p_aluno uuid, p_turma uuid) returns void language plpgsql security definer set search_path = public as $$
declare a alunos; o turmas; d turmas; est uuid; novo uuid;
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
    -- Aluno que volta usa o cadastro que a escola já tinha.
    with recursive c(id) as (select a.id union select x.origem_id from alunos x join c on c.id = x.id where x.origem_id is not null)
    select x.estudante_id into est from c join alunos x on x.id = c.id join estudantes e on e.id = x.estudante_id
     where e.escola_id = d.escola_id limit 1;
    if est is null then
      est := gen_random_uuid();
      insert into estudantes select (jsonb_populate_record(e, jsonb_build_object('id', est, 'escola_id', d.escola_id, 'matricula', null, 'criado_em', now()))).*
        from estudantes e where e.id = a.estudante_id;
    end if;
  end if;

  update alunos set ativo = false where id = a.id;
  insert into alunos (turma_id, nome, numero, nascimento, matricula_sge, origem_id, estudante_id)
  values (d.id, a.nome, (select coalesce(max(numero), 0) + 1 from alunos where turma_id = d.id), a.nascimento, a.matricula_sge, a.id, est)
  returning id into novo;
  -- Laudo e PEI seguem o aluno (a escola de origem mantém os dela).
  insert into alunos_laudos select (jsonb_populate_record(l, jsonb_build_object('aluno_id', novo))).* from alunos_laudos l where l.aluno_id = a.id;
  insert into alunos_pei select (jsonb_populate_record(p, jsonb_build_object('aluno_id', novo))).* from alunos_pei p where p.aluno_id = a.id;
end $$;

-- Intervenções, conduta e encaminhamentos dos anos e escolas anteriores.
create or replace function registros_anteriores(p_aluno uuid)
returns table (data date, tipo text, texto text, escola text, turma text) language plpgsql stable security definer set search_path = public as $$
declare t turmas;
begin
  select y.* into t from alunos a join turmas y on y.id = a.turma_id where a.id = p_aluno;
  if t.id is null or not equipe_da_escola(t.escola_id) then raise exception 'Sem acesso ao histórico deste aluno'; end if;
  return query
  with recursive c(id) as (
    select origem_id from alunos where id = p_aluno and origem_id is not null
    union select x.origem_id from alunos x join c on c.id = x.id where x.origem_id is not null
  ), r as (
    select q.aluno_id, q.data, 'Intervenção'::text tipo, concat_ws(' · ', nullif(q.objetivo, ''), nullif(q.atividade, ''), nullif(q.observacao, '')) texto
      from acompanhamentos q join c on c.id = q.aluno_id
    union all
    select q.aluno_id, q.data, 'Conduta', concat_ws(' · ', coalesce(q.conduta, q.tipo), nullif(q.descricao, ''))
      from registros_conduta q join c on c.id = q.aluno_id
    union all
    select q.aluno_id, q.criado_em::date, 'Encaminhamento', concat_ws(' · ', q.motivo, nullif(q.devolutiva, ''))
      from encaminhamentos q join c on c.id = q.aluno_id
     where eh_admin() or eh_pedagogo_da(t.escola_id) or tem_nivel(t.escola_id, array['gestao', 'pedagogico'])
  )
  select r.data, r.tipo, r.texto, e.nome, y.nome from r join alunos x on x.id = r.aluno_id join turmas y on y.id = x.turma_id join escolas e on e.id = y.escola_id
  order by r.data desc;
end $$;

revoke all on function turmas_para_transferir(uuid), transferir_aluno(uuid, uuid), registros_anteriores(uuid) from public, anon;
grant execute on function turmas_para_transferir(uuid), transferir_aluno(uuid, uuid), registros_anteriores(uuid) to authenticated;

-- Ano encerrado: a turma vai para o arquivo com todos os registros (também intervenções, encaminhamentos e devolutivas).
drop trigger if exists trava_ano on acompanhamentos;
create trigger trava_ano before insert or update or delete on acompanhamentos for each row execute function trava_ano('turma_id');
drop trigger if exists trava_ano on encaminhamentos;
create trigger trava_ano before insert or update or delete on encaminhamentos for each row execute function trava_ano('turma_id');
drop trigger if exists trava_ano on devolutivas;
create trigger trava_ano before insert or update or delete on devolutivas for each row execute function trava_ano('turma_id');
