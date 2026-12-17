-- DUCAI 0050 (pedido do usuário, 17/12/2026): nova matrícula pelo menu, escolhendo a turma.
-- Turma consolidada: o aluno novo recebe o próximo número da chamada. Turma em organização (virada): chamada em ordem alfabética.
create or replace function public.renumerar_turma(p_turma uuid) returns void language sql security definer set search_path = public as $$
  update alunos a set numero = o.n from (
    select id, row_number() over (order by translate(lower(nome), 'áàâãäéèêëíìîïóòôõöúùûüç', 'aaaaaeeeeiiiiooooouuuuc'), nome) n
      from alunos where turma_id = p_turma and ativo) o
   where a.id = o.id
$$;
create or replace function public.matricular_aluno(p_turma uuid, p_nome text) returns uuid language plpgsql security definer set search_path = public as $$
declare t record; id uuid;
begin
  select * into t from turmas where turmas.id = p_turma and dono_id is null;
  if not found then raise exception 'Turma não encontrada.'; end if;
  if not (pode_virada(t.escola_id) or gere_turma(p_turma)) then raise exception 'Só a secretaria escolar, o pedagógico ou o administrador faz matrículas.'; end if;
  if length(trim(coalesce(p_nome, ''))) < 5 or position(' ' in trim(p_nome)) = 0 then raise exception 'Informe o nome completo do aluno.'; end if;
  insert into alunos (turma_id, nome, numero)
  values (p_turma, trim(p_nome), (select coalesce(max(numero), 0) + 1 from alunos where turma_id = p_turma))
  returning alunos.id into id;
  if not t.liberada then perform renumerar_turma(p_turma); end if;
  return id;
end $$;
grant execute on function public.matricular_aluno(uuid, text) to authenticated;

-- Na organização da virada, a chamada fica em ordem alfabética
create or replace function public.remanejar_aluno(p_aluno uuid, p_destino uuid) returns void language plpgsql security definer set search_path = public as $$
declare a record; o record; d record; serie_cursada text;
begin
  select * into a from alunos where id = p_aluno;
  select * into o from turmas where id = a.turma_id;
  select * into d from turmas where id = p_destino;
  perform turma_em_preparacao(o.id); perform turma_em_preparacao(d.id);
  if d.escola_id <> o.escola_id or d.ano_letivo <> o.ano_letivo then raise exception 'A turma de destino precisa ser da mesma escola e do mesmo ano.'; end if;
  select t.serie into serie_cursada from alunos x join turmas t on t.id = x.turma_id where x.id = a.origem_id;
  if coalesce(d.serie, '') <> coalesce(o.serie, '') and coalesce(d.serie, '') <> coalesce(serie_cursada, '#') then
    raise exception 'Remaneje para uma turma da mesma série (%). Aluno retido vai para a série que cursou (%).', o.serie, coalesce(serie_cursada, '—'); end if;
  update alunos set turma_id = p_destino where id = p_aluno;
  perform renumerar_turma(o.id); perform renumerar_turma(d.id);
end $$;
-- Turmas migradas já entram com a chamada em ordem alfabética
create or replace function public.renumerar_preparacao() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from turmas where id = new.turma_id and not liberada and origem_id is not null) then perform renumerar_turma(new.turma_id); end if;
  return null;
end $$;
drop trigger if exists renumerar_preparacao on public.alunos;
create trigger renumerar_preparacao after insert on public.alunos for each row when (new.origem_id is not null) execute function public.renumerar_preparacao();
select 'ok';
