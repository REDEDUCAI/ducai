-- Auditoria de segurança (19/12/2026): funções do banco fechadas para quem não fez login.
-- 1) Toda função do schema public deixa de ser executável por visitante anônimo (anon) e por PUBLIC.
--    Usuários logados continuam com acesso, exceto às funções internas (só usadas por outras funções e gatilhos).
-- 2) Visitante anônimo só executa o que as páginas públicas usam: municípios do cadastro, contestação de CPF,
--    prova online e ranking público.
-- 3) verificar_cadastro deixa de ser chamada de fora (o gatilho do cadastro continua usando), para não revelar
--    se um CPF já tem conta.
-- 4) contestar_cpf ganha limite geral (30 por hora) contra envio em massa.
-- 5) Visitante anônimo deixa de ler a tabela escolas (não usava; expunha criado_por).

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind = 'f'
             and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')  -- funções de extensões ficam como estão
  loop
    execute format('revoke execute on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
    if f.proname not in ('cpf_hmac', 'rede_oficial', 'importar_alunos', 'verificar_cadastro', 'puxar_estrutura', 'renumerar_turma') then
      execute format('grant execute on function %s to authenticated', f.sig);
    else
      execute format('revoke execute on function %s from authenticated', f.sig);
    end if;
  end loop;
end $$;

-- Funções criadas daqui em diante não ficam abertas ao anônimo por padrão
alter default privileges in schema public revoke execute on functions from public, anon;

grant execute on function public.catalogo_municipios(text) to anon;
grant execute on function public.contestar_cpf(text, text, text, text) to anon;
grant execute on function public.prova_online_abrir(text) to anon;
grant execute on function public.prova_online_enviar(text, int[]) to anon;
grant execute on function public.ranking_publico(uuid) to anon;

create or replace function public.contestar_cpf(p_cpf text, p_nome text, p_email text, p_mensagem text) returns text
language plpgsql security definer set search_path = public as $$
declare c text := cpf_digitos(p_cpf);
begin
  if not cpf_valido(c) then return 'cpf_invalido'; end if;
  if length(trim(coalesce(p_nome, ''))) < 3 or p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return 'dados'; end if;
  if (select count(*) from contestacoes_cpf where cpf_hash = cpf_hmac(c) and criada_em > now() - interval '1 day') >= 3 then return 'limite'; end if;
  if (select count(*) from contestacoes_cpf where criada_em > now() - interval '1 hour') >= 30 then return 'limite'; end if;
  insert into contestacoes_cpf (cpf_hash, cpf_mascara, nome, email, mensagem)
  values (cpf_hmac(c), '***.' || substr(c, 4, 3) || '.' || substr(c, 7, 3) || '-**', trim(p_nome), lower(trim(p_email)), left(p_mensagem, 1000));
  return 'ok';
end $$;

drop policy if exists escolas_ler_cadastro on public.escolas;
revoke select on public.escolas from anon;
