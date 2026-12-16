-- Modo demonstração (decisão do usuário, 16/12/2026): conta pendente explora a ESCOLA DEMONSTRAÇÃO com dados fictícios
alter table public.escolas add column if not exists demo boolean not null default false;

do $$ declare r uuid; e uuid; g uuid; begin
  select id into r from redes where nome = 'Rede Demonstração';
  if r is null then insert into redes (nome, municipio, uf, tipo) values ('Rede Demonstração', 'Demonstração', 'ES', 'outra') returning id into r; end if;
  select id into e from escolas where demo;
  if e is null then
    insert into escolas (rede_id, nome, municipio, uf, modo, demo, etapas)
    values (r, 'ESCOLA DEMONSTRAÇÃO DUCAI', 'Demonstração', 'ES', 'avulsa', true, '{"Ensino Fundamental - Anos Finais"}');
  end if;
  select id into g from redes where nome = 'Rede Guarapari';
  -- Calendário fictício da demonstração: mesmas datas do calendário 2027 de Guarapari, já publicado
  insert into trimestres (rede_id, ano_letivo, numero, inicio, fim)
    select r, ano_letivo, numero, inicio, fim from trimestres where rede_id = g and ano_letivo = 2027
    on conflict (rede_id, ano_letivo, numero) do nothing;
  insert into calendarios (rede_id, ano_letivo, situacao, fonte, publicado_em)
    values (r, 2027, 'publicado', 'Demonstração (cópia das datas de Guarapari 2027)', now()) on conflict do nothing;
  if not exists (select 1 from calendario_eventos where rede_id = r) then
    insert into calendario_eventos (rede_id, ano_letivo, inicio, fim, titulo, tipo)
      select r, ano_letivo, inicio, fim, titulo, tipo from calendario_eventos where rede_id = g and ano_letivo = 2027;
  end if;
end $$;

create or replace function public.escola_demo() returns uuid language sql stable as $$ select id from public.escolas where demo limit 1 $$;
grant execute on function public.escola_demo() to authenticated;

-- Conta pendente só atua na escola de demonstração
create or replace function public.atuacao_pendente() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select papel from perfis where id = new.perfil_id) = 'pendente' and new.escola_id <> escola_demo() then
    raise exception 'Antes da autorização, use a escola de demonstração.';
  end if;
  return new;
end $$;
drop trigger if exists atuacao_pendente on public.atuacoes;
create trigger atuacao_pendente before insert on public.atuacoes for each row execute function public.atuacao_pendente();

-- Entrar na demonstração: prepara o espaço individual com dados fictícios
create or replace function public.entrar_demo() returns text language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); p perfis; d uuid := escola_demo(); t uuid; t1 uuid; c record; seg date := date_trunc('week', now())::date;
  nomes text[] := array['Ana Clara Souza','Bruno Henrique Lima','Camila Rocha','Davi Martins','Eduarda Alves','Felipe Costa','Gabriela Nunes','Heitor Ribeiro','Isabela Freitas','João Pedro Dias','Larissa Moreira','Miguel Santos'];
  comps text[];
begin
  select * into p from perfis where id = u;
  if p.papel <> 'pendente' then return 'nao_pendente'; end if;
  -- limpeza: espaços de demonstração com mais de 30 dias
  delete from turmas where escola_id = d and dono_id in (select id from perfis where criado_em < now() - interval '30 days');
  delete from compromissos where escola_id = d and perfil_id in (select id from perfis where criado_em < now() - interval '30 days');
  insert into atuacoes (perfil_id, escola_id) values (u, d) on conflict do nothing;
  update perfis set modo_trabalho = 'autonomo', escola_ativa_id = d where id = u;
  if exists (select 1 from turmas where dono_id = u and escola_id = d) then return 'ok'; end if;
  comps := coalesce(nullif(p.componentes_solicitados, '{}'), array['MA', 'LP']);
  for c in select * from (values ('6º A', '6º ano'), ('9º A', '9º ano')) v(nome, serie) loop
    insert into turmas (escola_id, ano_letivo, nome, serie, turno, dono_id) values (d, 2027, c.nome, c.serie, 'Matutino', u) returning id into t;
    t1 := coalesce(t1, t);
    insert into vinculos (professor_id, turma_id, componente_id) select u, t, id from componentes where codigo = any(comps[1:2]);
    insert into alunos (turma_id, numero, nome) select t, i, nomes[i] from generate_series(1, 12) i;
  end loop;
  insert into planos_trimestrais (professor_id, turma_id, turmas_ids, componente_id, ano_letivo, trimestre, habilidades, objetivos, metodologia, recursos, avaliacao)
    select u, t1, array[t1], id, 2027, 1, '{}', 'EXEMPLO: reconhecer e aplicar os conteúdos do trimestre em situações do cotidiano.',
      'EXEMPLO: aulas dialogadas, atividades em grupo e resolução de problemas.', 'EXEMPLO: livro didático, quadro, projetor e materiais concretos.',
      'EXEMPLO: avaliações contínuas, trabalho em grupo e prova.'
    from componentes where codigo = comps[1];
  insert into compromissos (perfil_id, escola_id, titulo, inicio, fim, prioridade) values
    (u, d, 'EXEMPLO: entregar plano trimestral', seg + time '08:00', seg + time '09:00', 'alta'),
    (u, d, 'EXEMPLO: reunião pedagógica', seg + 2 + time '14:00', seg + 2 + time '15:30', 'media'),
    (u, d, 'EXEMPLO: separar material da aula prática', seg + 4 + time '10:00', seg + 4 + time '10:30', 'baixa');
  return 'ok';
end $$;
grant execute on function public.entrar_demo() to authenticated;

-- Ao ser autorizada, a pessoa sai da demonstração (o espaço demo é apagado)
create or replace function public.sair_demo() returns trigger language plpgsql security definer set search_path = public as $$
declare d uuid := escola_demo(); begin
  if old.papel = 'pendente' and new.papel <> 'pendente' then
    delete from turmas where dono_id = new.id and escola_id = d;
    delete from compromissos where perfil_id = new.id and escola_id = d;
    delete from atuacoes where perfil_id = new.id and escola_id = d;
    if new.escola_ativa_id = d then new.escola_ativa_id := null; end if;
    new.modo_trabalho := case when new.escola_id is null then 'autonomo' else 'rede' end;
  end if;
  return new;
end $$;
drop trigger if exists sair_demo on public.perfis;
create trigger sair_demo before update of papel on public.perfis for each row execute function public.sair_demo();

select (select count(*) from escolas where demo) escola_demo, (select count(*) from trimestres t join redes r on r.id = t.rede_id where r.nome = 'Rede Demonstração') trimestres,
  (select count(*) from calendario_eventos e join redes r on r.id = e.rede_id where r.nome = 'Rede Demonstração') eventos;
