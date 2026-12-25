-- DUCAI 0353 (pedido do usuário, 25/12/2026): atividades online identificam aluno e turma por código individual,
-- no formato do código das provas, com 4 caracteres sorteados (ex.: M12S-K7QX) para o colega não adivinhar.
-- Um código por matrícula na turma, que o professor pode trocar. O aluno não digita mais o nome.
-- Na sessão, o código fica preso ao primeiro aparelho; outra tentativa é recusada e avisada ao professor.
alter table public.alunos add column if not exists codigo_acesso text;
create unique index if not exists alunos_codigo_acesso on public.alunos (codigo_acesso);

create or replace function public.gerar_codigo_acesso() returns trigger language plpgsql security definer set search_path = public as $$
declare partes text[]; base text; novo text;
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- sem 0, O, 1 e I, que se confundem no papel
begin
  if tg_op = 'UPDATE' and old.codigo_acesso is not null and coalesce(current_setting('ducai.novo_codigo', true), '') <> '1' then new.codigo_acesso := old.codigo_acesso; return new; end if; -- não muda
  partes := regexp_split_to_array(btrim(regexp_replace(
    translate(upper(new.nome), 'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ', 'AAAAAAAAAAEEEEEEEEIIIIIIIIOOOOOOOOOOUUUUUUUUCCNN'),
    '[^A-Z ]', '', 'g')), '\s+');
  base := coalesce(nullif(left(partes[1], 1), ''), 'X') || coalesce(new.numero, 0)::text
       || coalesce(nullif(left(partes[array_length(partes, 1)], 1), ''), 'X');
  for i in 1 .. 200 loop
    select base || '-' || string_agg(substr(letras, 1 + floor(random() * 32)::int, 1), '') into novo from generate_series(1, 4);
    if not exists (select 1 from alunos where codigo_acesso = novo) then new.codigo_acesso := novo; return new; end if;
  end loop;
  new.codigo_acesso := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  return new;
end $$;
revoke execute on function public.gerar_codigo_acesso() from public, anon, authenticated;
drop trigger if exists zz_codigo_acesso on public.alunos;
create trigger zz_codigo_acesso before insert or update on public.alunos for each row execute function public.gerar_codigo_acesso();
-- Gera o código de quem já está cadastrado, inclusive em anos encerrados: só o código é preenchido, as outras travas ficam fora
alter table public.alunos disable trigger user;
alter table public.alunos enable trigger zz_codigo_acesso;
update public.alunos set codigo_acesso = null where codigo_acesso is null;
alter table public.alunos enable trigger user;

-- Aluno da turma pelo código (com ou sem hífen, maiúsculas ou não). Uso interno.
create or replace function public.aluno_por_codigo(p_turma uuid, p_codigo text) returns uuid language sql stable security definer set search_path = public as $$
  select id from alunos where turma_id = p_turma and ativo
    and replace(codigo_acesso, '-', '') = regexp_replace(upper(coalesce(p_codigo, '')), '[^A-Z0-9]', '', 'g')
$$;

alter table public.cidade_participantes add column if not exists aparelho text, add column if not exists bloqueios int not null default 0;

create or replace function public.cidade_entrar_codigo(p_codigo text, p_aluno text, p_aparelho text) returns json language plpgsql security definer set search_path = public as $$
declare s cidade_sessoes; a uuid; p cidade_participantes; ap text := nullif(left(btrim(p_aparelho), 40), '');
begin
  select * into s from cidade_sessoes where codigo = lower(btrim(p_codigo));
  if s.id is null or s.situacao = 'encerrada' or s.expira_em < now() then raise exception 'Esta sessão não está aberta. Fale com o professor.'; end if;
  a := aluno_por_codigo(s.turma_id, p_aluno);
  if a is null or ap is null then raise exception 'Código não encontrado nesta turma. Confira ou peça ao professor.'; end if;
  insert into cidade_participantes (sessao_id, aluno_id) values (s.id, a) on conflict (sessao_id, aluno_id) do nothing;
  select * into p from cidade_participantes where sessao_id = s.id and aluno_id = a for update;
  if p.aparelho is not null and p.aparelho <> ap then
    update cidade_participantes set bloqueios = bloqueios + 1 where id = p.id; -- devolve o erro sem desfazer a contagem
    return json_build_object('erro', 'Este código já está em uso em outro aparelho. Chame o professor.');
  end if;
  update cidade_participantes set aparelho = ap, entrou_em = coalesce(entrou_em, now()), visto_em = now() where id = p.id;
  return cidade_estado(p.token);
end $$;

alter table public.expedicao_participantes add column if not exists aparelho text, add column if not exists bloqueios int not null default 0;

create or replace function public.expedicao_entrar_codigo(p_codigo text, p_aluno text, p_aparelho text) returns json language plpgsql security definer set search_path = public as $$
declare s expedicao_sessoes; a uuid; p expedicao_participantes; ap text := nullif(left(btrim(p_aparelho), 40), '');
begin
  select * into s from expedicao_sessoes where codigo = lower(btrim(p_codigo));
  if s.id is null or s.situacao = 'encerrada' or s.expira_em < now() then raise exception 'Esta sessão não está aberta. Fale com o professor.'; end if;
  a := aluno_por_codigo(s.turma_id, p_aluno);
  if a is null or ap is null then raise exception 'Código não encontrado nesta turma. Confira ou peça ao professor.'; end if;
  insert into expedicao_participantes (sessao_id, aluno_id) values (s.id, a) on conflict (sessao_id, aluno_id) do nothing;
  select * into p from expedicao_participantes where sessao_id = s.id and aluno_id = a for update;
  if p.aparelho is not null and p.aparelho <> ap then
    update expedicao_participantes set bloqueios = bloqueios + 1 where id = p.id; -- devolve o erro sem desfazer a contagem
    return json_build_object('erro', 'Este código já está em uso em outro aparelho. Chame o professor.');
  end if;
  update expedicao_participantes set aparelho = ap, entrou_em = coalesce(entrou_em, now()), visto_em = now() where id = p.id;
  return expedicao_estado(p.token);
end $$;

-- Quem abre atividades para a turma (mesma regra da criação de sessão)
create or replace function public.cuida_da_turma(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(dona_da_turma(p_turma), false) or coalesce(eh_admin(), false)
    or exists (select 1 from vinculos v where v.turma_id = p_turma and v.professor_id = auth.uid())
    or exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null and eh_pedagogo_da(t.escola_id))
$$;
-- Código vazado: o professor gera outro. O antigo deixa de valer.
create or replace function public.novo_codigo_aluno(p_aluno uuid) returns text language plpgsql security definer set search_path = public as $$
declare novo text;
begin
  if not exists (select 1 from alunos where id = p_aluno and cuida_da_turma(turma_id)) then raise exception 'Aluno não encontrado.'; end if;
  perform set_config('ducai.novo_codigo', '1', true);
  update alunos set codigo_acesso = null where id = p_aluno returning codigo_acesso into novo;
  perform set_config('ducai.novo_codigo', '', true);
  return novo;
end $$;
-- Troca de aparelho (bateria, outro computador): o professor libera
create or replace function public.liberar_aparelho(p_tipo text, p_sessao uuid, p_aluno uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_tipo = 'cidade' and exists (select 1 from cidade_sessoes s where s.id = p_sessao and (s.autor_id = auth.uid() or cuida_da_turma(s.turma_id))) then
    update cidade_participantes set aparelho = null, bloqueios = 0 where sessao_id = p_sessao and aluno_id = p_aluno;
  elsif p_tipo = 'expedicao' and exists (select 1 from expedicao_sessoes s where s.id = p_sessao and expedicao_pode(s.turma_id, s.autor_id)) then
    update expedicao_participantes set aparelho = null, bloqueios = 0 where sessao_id = p_sessao and aluno_id = p_aluno;
  else raise exception 'Sessão não encontrada.'; end if;
end $$;

revoke execute on function public.aluno_por_codigo(uuid, text), public.cuida_da_turma(uuid), public.cidade_entrar_codigo(text, text, text), public.expedicao_entrar_codigo(text, text, text),
  public.novo_codigo_aluno(uuid), public.liberar_aparelho(text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.cidade_entrar_codigo(text, text, text), public.expedicao_entrar_codigo(text, text, text) to anon, authenticated;
grant execute on function public.novo_codigo_aluno(uuid), public.liberar_aparelho(text, uuid, uuid) to authenticated;
-- A entrada pelo nome deixa de existir
drop function if exists public.cidade_entrar(text, text, text);
drop function if exists public.expedicao_entrar(text, text, text);
select count(*) as alunos_sem_codigo from public.alunos where codigo_acesso is null;
