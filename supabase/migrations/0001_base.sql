-- DUCAI 0001: base (redes, escolas, perfis, turmas, componentes, vínculos) + RLS
-- Somente aditiva. Executar uma vez no SQL Editor do Supabase.

create type public.papel as enum ('pendente', 'professor', 'pedagogo', 'admin');

create table public.redes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  municipio text,
  uf char(2),
  criado_em timestamptz not null default now()
);

create table public.escolas (
  id uuid primary key default gen_random_uuid(),
  rede_id uuid references public.redes(id),
  nome text not null,
  inep text unique,
  criado_em timestamptz not null default now()
);

create table public.perfis (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text,
  papel public.papel not null default 'pendente',
  escola_id uuid references public.escolas(id),
  criado_em timestamptz not null default now()
);

create table public.componentes (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  nome text not null
);

create table public.turmas (
  id uuid primary key default gen_random_uuid(),
  escola_id uuid not null references public.escolas(id),
  ano_letivo int not null,
  nome text not null,
  serie text,
  turno text,
  criado_em timestamptz not null default now(),
  unique (escola_id, ano_letivo, nome)
);

create table public.vinculos (
  id uuid primary key default gen_random_uuid(),
  professor_id uuid not null references public.perfis(id) on delete cascade,
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id),
  criado_em timestamptz not null default now(),
  unique (professor_id, turma_id, componente_id)
);

-- Perfil criado automaticamente no cadastro
create function public.novo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, nome, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'nome', ''), new.email);
  return new;
end $$;

create trigger ao_criar_usuario after insert on auth.users
for each row execute function public.novo_usuario();

-- Funções auxiliares das regras de acesso
create function public.meu_papel() returns public.papel
language sql stable security definer set search_path = public as $$
  select papel from public.perfis where id = auth.uid()
$$;

create function public.minha_escola() returns uuid
language sql stable security definer set search_path = public as $$
  select escola_id from public.perfis where id = auth.uid()
$$;

create function public.eh_admin() returns boolean
language sql stable as $$ select coalesce(public.meu_papel() = 'admin', false) $$;

create function public.eh_pedagogo_da(escola uuid) returns boolean
language sql stable as $$
  select coalesce(public.meu_papel() = 'pedagogo' and public.minha_escola() = escola, false)
$$;

-- Liberação de usuários (pedagogo libera só professor da própria escola)
create function public.definir_perfil(usuario uuid, novo_papel public.papel, escola uuid)
returns void language plpgsql security definer set search_path = public as $$
declare alvo public.perfis;
begin
  select * into alvo from public.perfis where id = usuario;
  if alvo.id is null then raise exception 'Usuário não encontrado'; end if;
  if public.eh_admin() then
    update public.perfis set papel = novo_papel, escola_id = escola where id = usuario;
  elsif public.meu_papel() = 'pedagogo'
    and escola = public.minha_escola()
    and novo_papel in ('pendente', 'professor')
    and alvo.papel in ('pendente', 'professor')
    and (alvo.escola_id is null or alvo.escola_id = escola) then
    update public.perfis set papel = novo_papel, escola_id = escola where id = usuario;
  else
    raise exception 'Sem permissão';
  end if;
end $$;

-- RLS
alter table public.redes enable row level security;
alter table public.escolas enable row level security;
alter table public.perfis enable row level security;
alter table public.componentes enable row level security;
alter table public.turmas enable row level security;
alter table public.vinculos enable row level security;

create policy redes_ler on public.redes for select to authenticated using (true);
create policy redes_admin on public.redes for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

create policy escolas_ler on public.escolas for select to authenticated using (true);
create policy escolas_admin on public.escolas for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

create policy componentes_ler on public.componentes for select to authenticated using (true);
create policy componentes_admin on public.componentes for all to authenticated using (public.eh_admin()) with check (public.eh_admin());

create policy perfis_ler on public.perfis for select to authenticated using (
  id = auth.uid() or public.eh_admin()
  or (public.meu_papel() = 'pedagogo' and (escola_id = public.minha_escola() or papel = 'pendente'))
);
create policy perfis_proprio_nome on public.perfis for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
revoke update on public.perfis from authenticated;
grant update (nome) on public.perfis to authenticated;

create policy turmas_ler on public.turmas for select to authenticated
  using (escola_id = public.minha_escola() or public.eh_admin());
create policy turmas_gerir on public.turmas for all to authenticated
  using (public.eh_pedagogo_da(escola_id) or public.eh_admin())
  with check (public.eh_pedagogo_da(escola_id) or public.eh_admin());

create policy vinculos_ler on public.vinculos for select to authenticated using (
  professor_id = auth.uid() or public.eh_admin()
  or exists (select 1 from public.turmas t where t.id = turma_id and public.eh_pedagogo_da(t.escola_id))
);
create policy vinculos_gerir on public.vinculos for all to authenticated
  using (public.eh_admin() or exists (select 1 from public.turmas t where t.id = turma_id and public.eh_pedagogo_da(t.escola_id)))
  with check (public.eh_admin() or exists (select 1 from public.turmas t where t.id = turma_id and public.eh_pedagogo_da(t.escola_id)));

-- Dados iniciais do laboratório
with r as (
  insert into public.redes (nome, municipio, uf)
  values ('Rede Municipal de Ensino de Guarapari', 'Guarapari', 'ES') returning id
), e as (
  insert into public.escolas (rede_id, nome, inep)
  select id, 'EMEF Marinalva Aragão Amorim', '32073364' from r returning id
)
insert into public.turmas (escola_id, ano_letivo, nome, serie, turno)
select e.id, 2027, t.nome, t.serie, 'Matutino'
from e, (values ('6º A','6º ano'),('6º B','6º ano'),('7º A','7º ano'),('7º B','7º ano'),('7º C','7º ano'),
                ('8º A','8º ano'),('8º B','8º ano'),('9º A','9º ano'),('9º B','9º ano'),('9º C','9º ano')) as t(nome, serie);

insert into public.componentes (codigo, nome) values
  ('LP', 'Língua Portuguesa'), ('MA', 'Matemática'), ('CI', 'Ciências'), ('HI', 'História'),
  ('GE', 'Geografia'), ('EF', 'Educação Física'), ('AR', 'Arte'), ('LI', 'Língua Inglesa');
