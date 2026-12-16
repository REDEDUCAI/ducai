-- DUCAI 0026: uma conta por CPF, sem custo (validação própria + CPF protegido por HMAC), e-mails descartáveis, contestação
create extension if not exists pgcrypto with schema extensions;

-- Segredo do HMAC: ninguém lê pela API
create table if not exists public.segredos (nome text primary key, valor text not null);
revoke all on public.segredos from anon, authenticated;
alter table public.segredos enable row level security;
insert into public.segredos values ('cpf', encode(extensions.gen_random_bytes(32), 'hex')) on conflict do nothing;

alter table public.perfis
  add column if not exists cpf_hash text unique,
  add column if not exists cpf_mascara text,
  add column if not exists nascimento date,
  add column if not exists cpf_uf text,
  add column if not exists cpf_status text;

-- Lista pública de domínios de e-mail descartáveis (disposable-email-domains, CC0)
create table if not exists public.dominios_descartaveis (dominio text primary key);
alter table public.dominios_descartaveis enable row level security;
revoke all on public.dominios_descartaveis from anon, authenticated;

create or replace function public.cpf_digitos(p text) returns text language sql immutable as $$ select regexp_replace(coalesce(p, ''), '\D', '', 'g') $$;

-- Algoritmo oficial dos dígitos verificadores
create or replace function public.cpf_valido(p text) returns boolean language plpgsql immutable as $$
declare c text := public.cpf_digitos(p); s int; d int; i int;
begin
  if length(c) <> 11 or c ~ '^(\d)\1{10}$' then return false; end if;
  s := 0; for i in 1..9 loop s := s + substr(c, i, 1)::int * (11 - i); end loop;
  d := (s * 10) % 11; if d = 10 then d := 0; end if;
  if d <> substr(c, 10, 1)::int then return false; end if;
  s := 0; for i in 1..10 loop s := s + substr(c, i, 1)::int * (12 - i); end loop;
  d := (s * 10) % 11; if d = 10 then d := 0; end if;
  return d = substr(c, 11, 1)::int;
end $$;

-- Região fiscal (9º dígito), tabela da Receita Federal
create or replace function public.cpf_regiao_ok(p text, p_uf text) returns boolean language sql immutable as $$
  select case substr(public.cpf_digitos(p), 9, 1)
    when '1' then p_uf in ('DF','GO','MS','MT','TO') when '2' then p_uf in ('AC','AM','AP','PA','RO','RR')
    when '3' then p_uf in ('CE','MA','PI') when '4' then p_uf in ('AL','PB','PE','RN') when '5' then p_uf in ('BA','SE')
    when '6' then p_uf = 'MG' when '7' then p_uf in ('ES','RJ') when '8' then p_uf = 'SP'
    when '9' then p_uf in ('PR','SC') when '0' then p_uf = 'RS' end $$;

create or replace function public.cpf_hmac(p text) returns text language sql stable security definer set search_path = public as $$
  select encode(extensions.hmac(public.cpf_digitos(p), (select valor from segredos where nome = 'cpf'), 'sha256'), 'hex') $$;
revoke execute on function public.cpf_hmac(text) from public, anon, authenticated;

create or replace function public.email_descartavel(p_email text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from dominios_descartaveis where dominio = lower(split_part(p_email, '@', 2))) $$;

-- Conferência antes do cadastro: ok | cpf_invalido | cpf_existe | regiao | email_descartavel | nascimento
create or replace function public.verificar_cadastro(p_cpf text, p_email text, p_uf text, p_nascimento date) returns text
language plpgsql stable security definer set search_path = public as $$
begin
  if not cpf_valido(p_cpf) then return 'cpf_invalido'; end if;
  if p_nascimento is null or p_nascimento > current_date - interval '16 years' or p_nascimento < date '1920-01-01' then return 'nascimento'; end if;
  if coalesce(p_uf, '') <> '' and p_uf <> 'NS' and not cpf_regiao_ok(p_cpf, p_uf) then return 'regiao'; end if;
  if email_descartavel(p_email) then return 'email_descartavel'; end if;
  if exists (select 1 from perfis where cpf_hash = cpf_hmac(p_cpf)) then return 'cpf_existe'; end if;
  return 'ok';
end $$;
grant execute on function public.verificar_cadastro(text, text, text, date) to anon, authenticated;

-- Antes de gravar o usuário: valida e troca o CPF pelo HMAC + máscara (o número não fica guardado)
create or replace function public.cpf_no_cadastro() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb); c text := m->>'cpf'; r text;
begin
  if c is null then raise exception 'CPF obrigatório.'; end if;
  r := verificar_cadastro(c, new.email, m->>'cpf_uf', nullif(m->>'nascimento', '')::date);
  if r <> 'ok' then raise exception 'Cadastro recusado: %', r; end if;
  c := cpf_digitos(c);
  new.raw_user_meta_data := (m - 'cpf') || jsonb_build_object('cpf_hash', cpf_hmac(c), 'cpf_mascara', '***.' || substr(c, 4, 3) || '.' || substr(c, 7, 3) || '-**',
    'cpf_status', case when coalesce(m->>'cpf_uf', 'NS') = 'NS' then 'estrutura_valida' else 'regiao_coerente' end);
  return new;
end $$;
drop trigger if exists a_cpf_no_cadastro on auth.users;
create trigger a_cpf_no_cadastro before insert on auth.users for each row execute function public.cpf_no_cadastro();

-- Cópia para o perfil (depois que novo_usuario cria o perfil)
create or replace function public.cpf_para_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb; begin
  select raw_user_meta_data into m from auth.users where id = new.id;
  new.cpf_hash := m->>'cpf_hash'; new.cpf_mascara := m->>'cpf_mascara'; new.cpf_status := m->>'cpf_status';
  new.cpf_uf := nullif(m->>'cpf_uf', 'NS'); new.nascimento := nullif(m->>'nascimento', '')::date;
  return new;
end $$;
drop trigger if exists cpf_para_perfil on public.perfis;
create trigger cpf_para_perfil before insert on public.perfis for each row execute function public.cpf_para_perfil();

-- Quem já tem conta informa o CPF em Meu perfil
create or replace function public.definir_cpf(p_cpf text, p_nascimento date, p_uf text) returns text
language plpgsql security definer set search_path = public as $$
declare r text; c text := cpf_digitos(p_cpf);
begin
  if exists (select 1 from perfis where id = auth.uid() and cpf_hash is not null) then return 'ja_tem'; end if;
  r := verificar_cadastro(c, '', p_uf, p_nascimento);
  if r <> 'ok' then return r; end if;
  update perfis set cpf_hash = cpf_hmac(c), cpf_mascara = '***.' || substr(c, 4, 3) || '.' || substr(c, 7, 3) || '-**', nascimento = p_nascimento,
    cpf_uf = nullif(p_uf, 'NS'), cpf_status = case when coalesce(p_uf, 'NS') = 'NS' then 'estrutura_valida' else 'regiao_coerente' end where id = auth.uid();
  return 'ok';
end $$;
grant execute on function public.definir_cpf(text, date, text) to authenticated;

-- Contestação: "este CPF é meu e não fui eu"
create table if not exists public.contestacoes_cpf (
  id uuid primary key default gen_random_uuid(), cpf_hash text not null, cpf_mascara text, nome text not null, email text not null,
  mensagem text, criada_em timestamptz not null default now(), status text not null default 'aberta' check (status in ('aberta', 'resolvida', 'recusada')),
  resolvida_por uuid references public.perfis(id), resolvida_em timestamptz);
alter table public.contestacoes_cpf enable row level security;
create policy contestacoes_admin on public.contestacoes_cpf for all to authenticated using (public.eh_admin()) with check (public.eh_admin());
grant select, update on public.contestacoes_cpf to authenticated;

create or replace function public.contestar_cpf(p_cpf text, p_nome text, p_email text, p_mensagem text) returns text
language plpgsql security definer set search_path = public as $$
declare c text := cpf_digitos(p_cpf);
begin
  if not cpf_valido(c) then return 'cpf_invalido'; end if;
  if length(trim(coalesce(p_nome, ''))) < 3 or p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return 'dados'; end if;
  if (select count(*) from contestacoes_cpf where cpf_hash = cpf_hmac(c) and criada_em > now() - interval '1 day') >= 3 then return 'limite'; end if;
  insert into contestacoes_cpf (cpf_hash, cpf_mascara, nome, email, mensagem)
  values (cpf_hmac(c), '***.' || substr(c, 4, 3) || '.' || substr(c, 7, 3) || '-**', trim(p_nome), lower(trim(p_email)), left(p_mensagem, 1000));
  return 'ok';
end $$;
grant execute on function public.contestar_cpf(text, text, text, text) to anon, authenticated;

-- Admin: ver a conta que usa o CPF contestado e liberar o CPF dela
create or replace function public.contestacoes_detalhe() returns table(id uuid, cpf_mascara text, nome text, email text, mensagem text, criada_em timestamptz, status text, conta_id uuid, conta_nome text, conta_email text)
language sql stable security definer set search_path = public as $$
  select c.id, c.cpf_mascara, c.nome, c.email, c.mensagem, c.criada_em, c.status, p.id, p.nome, p.email
  from contestacoes_cpf c left join perfis p on p.cpf_hash = c.cpf_hash where public.eh_admin() order by c.status, c.criada_em desc $$;
grant execute on function public.contestacoes_detalhe() to authenticated;

create or replace function public.resolver_contestacao(p_id uuid, p_liberar boolean) returns void
language plpgsql security definer set search_path = public as $$
declare h text;
begin
  if not eh_admin() then raise exception 'Só o administrador.'; end if;
  select cpf_hash into h from contestacoes_cpf where id = p_id;
  if p_liberar then update perfis set cpf_hash = null, cpf_mascara = null, cpf_status = 'liberado_contestacao' where cpf_hash = h; end if;
  update contestacoes_cpf set status = case when p_liberar then 'resolvida' else 'recusada' end, resolvida_por = auth.uid(), resolvida_em = now() where id = p_id;
end $$;
grant execute on function public.resolver_contestacao(uuid, boolean) to authenticated;
-- Carga da lista (feita no SQL Editor, gerada a partir de
-- https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/main/disposable_email_blocklist.conf):
-- insert into public.dominios_descartaveis select unnest(array['0-mail.com', ...]) on conflict do nothing;
