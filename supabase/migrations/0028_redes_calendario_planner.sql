-- DUCAI 0028: toda escola pertence à sua rede oficial (estadual/municipal); calendário anual por rede aprovado pela administração; planner pessoal
-- 1) Rede oficial de cada escola do catálogo
update public.redes set uf = 'ES', tipo = 'municipal' where municipio = 'Guarapari' and uf is null;

create or replace function public.rede_oficial(p_dep text, p_uf text, p_municipio text) returns uuid
language plpgsql security definer set search_path = public as $$
declare r uuid;
begin
  if p_dep = 'Estadual' then
    select id into r from redes where tipo = 'estadual' and uf = p_uf limit 1;
    if r is null then insert into redes (nome, uf, tipo) values ('Rede Estadual ' || p_uf, p_uf, 'estadual') returning id into r; end if;
  else
    select id into r from redes where tipo = 'municipal' and uf = p_uf and lower(municipio) = lower(p_municipio) limit 1;
    if r is null then insert into redes (nome, municipio, uf, tipo) values ('Rede Municipal de ' || p_municipio || '/' || p_uf, p_municipio, p_uf, 'municipal') returning id into r; end if;
  end if;
  return r;
end $$;
revoke execute on function public.rede_oficial(text, text, text) from public, anon, authenticated;

-- Escolas já trazidas do catálogo sem rede
update public.escolas e set rede_id = public.rede_oficial(c.dependencia, c.uf, c.municipio)
from public.catalogo_escolas c where c.inep = e.inep and e.rede_id is null;

-- O professor não cria escola: escolhe uma escola oficial do catálogo e monta nela a sua estrutura de trabalho
create or replace function public.adicionar_escola_catalogo(p_inep text) returns uuid
language plpgsql security definer set search_path = public as $$
declare c catalogo_escolas; e uuid;
begin
  if auth.uid() is null then raise exception 'Faça login.'; end if;
  select * into c from catalogo_escolas where inep = p_inep;
  if not found then raise exception 'Escola não encontrada no catálogo.'; end if;
  select id into e from escolas where inep = p_inep limit 1;
  if e is null then
    insert into escolas (nome, inep, municipio, uf, localizacao, modo, censo_ano, rede_id)
    values (c.nome, c.inep, c.municipio, c.uf, c.localizacao, 'avulsa', c.censo_ano, rede_oficial(c.dependencia, c.uf, c.municipio)) returning id into e;
  else
    update escolas set rede_id = rede_oficial(c.dependencia, c.uf, c.municipio) where id = e and rede_id is null;
  end if;
  insert into atuacoes (perfil_id, escola_id) values (auth.uid(), e) on conflict do nothing;
  return e;
end $$;
-- Professor autônomo não cadastra escola fora do catálogo
drop policy if exists escolas_criar_autonomo on public.escolas;
drop policy if exists escolas_editar_autonomo on public.escolas;

-- 2) Calendário anual da rede: a administração insere e publica; todas as escolas da rede (também no autônomo) usam o publicado
create table if not exists public.calendarios (
  rede_id uuid not null references public.redes(id) on delete cascade,
  ano_letivo int not null,
  situacao text not null default 'rascunho' check (situacao in ('rascunho', 'publicado')),
  fonte text,
  publicado_em timestamptz, publicado_por uuid references public.perfis(id),
  primary key (rede_id, ano_letivo));
create table if not exists public.calendario_eventos (
  id uuid primary key default gen_random_uuid(),
  rede_id uuid not null references public.redes(id) on delete cascade,
  ano_letivo int not null,
  inicio date not null, fim date not null,
  titulo text not null,
  tipo text not null check (tipo in ('feriado', 'recesso', 'ferias', 'marco', 'conselho', 'recuperacao', 'planejamento', 'avaliacao', 'reuniao', 'outro')),
  check (fim >= inicio));
create index if not exists cal_eventos_rede_ano on public.calendario_eventos (rede_id, ano_letivo, inicio);
alter table public.calendarios enable row level security;
alter table public.calendario_eventos enable row level security;
create policy calendarios_ler on public.calendarios for select to authenticated using (situacao = 'publicado' or public.eh_admin());
create policy calendarios_admin on public.calendarios for all to authenticated using (public.eh_admin()) with check (public.eh_admin());
create policy cal_eventos_ler on public.calendario_eventos for select to authenticated using (public.eh_admin()
  or exists (select 1 from public.calendarios c where c.rede_id = calendario_eventos.rede_id and c.ano_letivo = calendario_eventos.ano_letivo and c.situacao = 'publicado'));
create policy cal_eventos_admin on public.calendario_eventos for all to authenticated using (public.eh_admin()) with check (public.eh_admin());
grant select, insert, update, delete on public.calendarios, public.calendario_eventos to authenticated;

-- Calendário Escolar 2027 do Ensino Fundamental (SEMED Guarapari, assinado em 03/12/2026): fica em RASCUNHO até a administração publicar
do $$ declare g uuid := (select id from public.redes where municipio = 'Guarapari' and tipo = 'municipal' limit 1);
begin
  insert into public.calendarios (rede_id, ano_letivo, fonte) values (g, 2027, 'Calendário Escolar 2027, Ensino Fundamental, SEMED Guarapari (assinado em 03/12/2026)') on conflict do nothing;
  if not exists (select 1 from public.calendario_eventos where rede_id = g and ano_letivo = 2027) then
  insert into public.calendario_eventos (rede_id, ano_letivo, inicio, fim, titulo, tipo) values
  (g,2027,'2027-01-01','2027-01-01','Confraternização Universal','feriado'),
  (g,2027,'2027-02-01','2027-02-02','Reunião geral e planejamento/formação','planejamento'),
  (g,2027,'2027-02-03','2027-02-03','Início das aulas e do 1º trimestre','marco'),
  (g,2027,'2027-02-08','2027-02-08','Recesso de Carnaval','recesso'),
  (g,2027,'2027-02-09','2027-02-09','Carnaval','feriado'),
  (g,2027,'2027-02-10','2027-02-10','Recesso de Carnaval','recesso'),
  (g,2027,'2027-03-26','2027-03-26','Paixão de Cristo','feriado'),
  (g,2027,'2027-04-05','2027-04-05','Nossa Senhora da Penha','feriado'),
  (g,2027,'2027-04-21','2027-04-21','Tiradentes','feriado'),
  (g,2027,'2027-05-01','2027-05-01','Dia do Trabalhador','feriado'),
  (g,2027,'2027-05-13','2027-05-13','Fim do 1º trimestre','marco'),
  (g,2027,'2027-05-14','2027-05-14','Conselho de classe do 1º trimestre','conselho'),
  (g,2027,'2027-05-17','2027-05-17','Início do 2º trimestre','marco'),
  (g,2027,'2027-05-27','2027-05-27','Corpus Christi','feriado'),
  (g,2027,'2027-05-28','2027-05-28','Recesso','recesso'),
  (g,2027,'2027-06-28','2027-06-28','Recesso','recesso'),
  (g,2027,'2027-06-29','2027-06-29','São Pedro','feriado'),
  (g,2027,'2027-07-12','2027-07-18','Férias de meio de ano','ferias'),
  (g,2027,'2027-08-27','2027-08-27','Fim do 2º trimestre','marco'),
  (g,2027,'2027-08-30','2027-08-30','Conselho de classe do 2º trimestre','conselho'),
  (g,2027,'2027-08-31','2027-08-31','Início do 3º trimestre','marco'),
  (g,2027,'2027-09-06','2027-09-06','Recesso','recesso'),
  (g,2027,'2027-09-07','2027-09-07','Independência do Brasil','feriado'),
  (g,2027,'2027-09-19','2027-09-19','Emancipação Política de Guarapari','feriado'),
  (g,2027,'2027-10-11','2027-10-11','Recesso (semana do Dia do Professor)','recesso'),
  (g,2027,'2027-10-12','2027-10-12','Nossa Senhora Aparecida','feriado'),
  (g,2027,'2027-10-13','2027-10-14','Recesso (semana do Dia do Professor)','recesso'),
  (g,2027,'2027-10-15','2027-10-15','Dia do Professor','feriado'),
  (g,2027,'2027-11-02','2027-11-02','Finados','feriado'),
  (g,2027,'2027-11-15','2027-11-15','Proclamação da República','feriado'),
  (g,2027,'2027-11-20','2027-11-20','Consciência Negra','feriado'),
  (g,2027,'2027-12-08','2027-12-08','Nossa Senhora da Conceição','feriado'),
  (g,2027,'2027-12-17','2027-12-17','Fim das aulas e do 3º trimestre','marco'),
  (g,2027,'2027-12-20','2027-12-20','Conselho de classe do 3º trimestre','conselho'),
  (g,2027,'2027-12-21','2027-12-22','Recuperação final','recuperacao'),
  (g,2027,'2027-12-23','2027-12-23','Conselho de classe final','conselho'),
  (g,2027,'2027-12-24','2027-12-27','Férias','ferias'),
  (g,2027,'2027-12-25','2027-12-25','Natal','feriado'),
  (g,2027,'2027-12-28','2027-12-29','NOA','outro'),
  (g,2027,'2027-12-30','2027-12-31','Férias','ferias');
  end if;
end $$;

-- 3) Planner pessoal (só o dono vê; gestor não acessa o planner pessoal). Contexto = escola de trabalho (null = pessoal)
create table if not exists public.compromissos (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  escola_id uuid references public.escolas(id) on delete set null,
  titulo text not null, descricao text,
  inicio timestamptz not null, fim timestamptz not null, dia_inteiro boolean not null default false,
  prioridade text check (prioridade in ('alta', 'media', 'baixa')),
  situacao text not null default 'pendente' check (situacao in ('pendente', 'cumprido', 'nao_cumprido', 'cancelado')),
  situacao_por uuid references public.perfis(id), situacao_em timestamptz, situacao_obs text,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  check (fim >= inicio));
create table if not exists public.notas_dia (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  escola_id uuid references public.escolas(id) on delete set null,
  data date not null, titulo text, conteudo text not null,
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now());
create table if not exists public.observacoes_periodo (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  escola_id uuid references public.escolas(id) on delete set null,
  tipo text not null check (tipo in ('semana', 'mes')), inicio date not null, texto text not null default '',
  criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now());
create unique index if not exists obs_periodo_unica on public.observacoes_periodo (perfil_id, coalesce(escola_id, '00000000-0000-0000-0000-000000000000'::uuid), tipo, inicio);
create index if not exists compromissos_dono on public.compromissos (perfil_id, inicio);
create index if not exists notas_dono on public.notas_dia (perfil_id, data);
alter table public.compromissos enable row level security;
alter table public.notas_dia enable row level security;
alter table public.observacoes_periodo enable row level security;
create policy compromissos_dono on public.compromissos for all to authenticated using (perfil_id = auth.uid()) with check (perfil_id = auth.uid());
create policy notas_dono on public.notas_dia for all to authenticated using (perfil_id = auth.uid()) with check (perfil_id = auth.uid());
create policy obs_dono on public.observacoes_periodo for all to authenticated using (perfil_id = auth.uid()) with check (perfil_id = auth.uid());
grant select, insert, update, delete on public.compromissos, public.notas_dia, public.observacoes_periodo to authenticated;

-- Situação: grava quem e quando mudou
create or replace function public.compromisso_situacao() returns trigger language plpgsql as $$
begin
  new.atualizado_em := now();
  if tg_op = 'INSERT' or new.situacao is distinct from old.situacao then new.situacao_por := auth.uid(); new.situacao_em := now(); end if;
  return new;
end $$;
drop trigger if exists compromisso_situacao on public.compromissos;
create trigger compromisso_situacao before insert or update on public.compromissos for each row execute function public.compromisso_situacao();

select (select count(*) from public.calendario_eventos) eventos, (select count(*) from public.escolas where rede_id is null) escolas_sem_rede, (select string_agg(nome, ' | ') from public.redes) redes;
