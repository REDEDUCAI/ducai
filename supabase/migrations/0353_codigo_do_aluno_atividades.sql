-- DUCAI 0353 (pedido do usuário, 25/12/2026): atividades online identificam aluno e turma por código individual,
-- no mesmo formato do código das provas (ex.: M12S-K7). Um código fixo por matrícula na turma. O aluno não digita mais o nome.
alter table public.alunos add column if not exists codigo_acesso text;
create unique index if not exists alunos_codigo_acesso on public.alunos (codigo_acesso);

create or replace function public.gerar_codigo_acesso() returns trigger language plpgsql security definer set search_path = public as $$
declare partes text[]; base text; novo text;
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- sem 0, O, 1 e I, que se confundem no papel
begin
  if tg_op = 'UPDATE' and old.codigo_acesso is not null then new.codigo_acesso := old.codigo_acesso; return new; end if; -- não muda
  partes := regexp_split_to_array(btrim(regexp_replace(
    translate(upper(new.nome), 'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ', 'AAAAAAAAAAEEEEEEEEIIIIIIIIOOOOOOOOOOUUUUUUUUCCNN'),
    '[^A-Z ]', '', 'g')), '\s+');
  base := coalesce(nullif(left(partes[1], 1), ''), 'X') || coalesce(new.numero, 0)::text
       || coalesce(nullif(left(partes[array_length(partes, 1)], 1), ''), 'X');
  for i in 1 .. 200 loop
    novo := base || '-' || substr(letras, 1 + floor(random() * 32)::int, 1) || substr(letras, 1 + floor(random() * 32)::int, 1);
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

create or replace function public.cidade_entrar_codigo(p_codigo text, p_aluno text) returns json language plpgsql security definer set search_path = public as $$
declare s cidade_sessoes; a uuid; tk uuid;
begin
  select * into s from cidade_sessoes where codigo = lower(btrim(p_codigo));
  if s.id is null or s.situacao = 'encerrada' or s.expira_em < now() then raise exception 'Esta sessão não está aberta. Fale com o professor.'; end if;
  a := aluno_por_codigo(s.turma_id, p_aluno);
  if a is null then raise exception 'Código não encontrado nesta turma. Confira ou peça ao professor.'; end if;
  insert into cidade_participantes (sessao_id, aluno_id) values (s.id, a) on conflict (sessao_id, aluno_id) do nothing;
  update cidade_participantes set entrou_em = coalesce(entrou_em, now()), visto_em = now() where sessao_id = s.id and aluno_id = a returning token into tk;
  return cidade_estado(tk);
end $$;

create or replace function public.expedicao_entrar_codigo(p_codigo text, p_aluno text) returns json language plpgsql security definer set search_path = public as $$
declare s expedicao_sessoes; a uuid; tk uuid;
begin
  select * into s from expedicao_sessoes where codigo = lower(btrim(p_codigo));
  if s.id is null or s.situacao = 'encerrada' or s.expira_em < now() then raise exception 'Esta sessão não está aberta. Fale com o professor.'; end if;
  a := aluno_por_codigo(s.turma_id, p_aluno);
  if a is null then raise exception 'Código não encontrado nesta turma. Confira ou peça ao professor.'; end if;
  insert into expedicao_participantes (sessao_id, aluno_id) values (s.id, a) on conflict (sessao_id, aluno_id) do nothing;
  update expedicao_participantes set entrou_em = coalesce(entrou_em, now()), visto_em = now() where sessao_id = s.id and aluno_id = a returning token into tk;
  return expedicao_estado(tk);
end $$;

revoke execute on function public.aluno_por_codigo(uuid, text), public.cidade_entrar_codigo(text, text), public.expedicao_entrar_codigo(text, text) from public, anon, authenticated;
grant execute on function public.cidade_entrar_codigo(text, text), public.expedicao_entrar_codigo(text, text) to anon, authenticated;
-- A entrada pelo nome deixa de existir
drop function if exists public.cidade_entrar(text, text, text);
drop function if exists public.expedicao_entrar(text, text, text);
select count(*) as alunos_sem_codigo from public.alunos where codigo_acesso is null;
