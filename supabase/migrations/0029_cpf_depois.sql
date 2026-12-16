-- Cadastro só com e-mail e senha; CPF em até 7 dias (decisão do usuário, 16/12/2026)
create or replace function public.cpf_no_cadastro() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb); c text := m->>'cpf'; r text;
begin
  if c is null then
    if email_descartavel(new.email) then raise exception 'Cadastro recusado: email_descartavel'; end if;
    return new;
  end if;
  r := verificar_cadastro(c, new.email, m->>'cpf_uf', nullif(m->>'nascimento', '')::date);
  if r <> 'ok' then raise exception 'Cadastro recusado: %', r; end if;
  c := cpf_digitos(c);
  new.raw_user_meta_data := (m - 'cpf') || jsonb_build_object('cpf_hash', cpf_hmac(c), 'cpf_mascara', '***.' || substr(c, 4, 3) || '.' || substr(c, 7, 3) || '-**',
    'cpf_status', case when coalesce(m->>'cpf_uf', 'NS') = 'NS' then 'estrutura_valida' else 'regiao_coerente' end);
  return new;
end $$;

alter table public.perfis add column if not exists cpf_prazo timestamptz default now() + interval '7 days';
update public.perfis set cpf_prazo = now() + interval '7 days' where cpf_hash is null;

-- Sem CPF não há autorização como professor ou pedagogo
create or replace function public.autorizar_so_com_cpf() returns trigger
language plpgsql as $$ begin
  if new.papel in ('professor', 'pedagogo') and old.papel = 'pendente' and new.cpf_hash is null then
    raise exception 'A pessoa ainda não informou o CPF.';
  end if;
  return new;
end $$;
drop trigger if exists autorizar_so_com_cpf on public.perfis;
create trigger autorizar_so_com_cpf before update of papel on public.perfis for each row execute function public.autorizar_so_com_cpf();

select count(*) filter (where cpf_hash is null) as sem_cpf, count(*) as total from public.perfis;
