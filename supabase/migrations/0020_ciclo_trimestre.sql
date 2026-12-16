-- DUCAI 0020: ciclo do trimestre (aguardando > aberto > em encerramento > fechado; reabertura com motivo)
alter table public.redes add column if not exists dias_encerramento int not null default 7 check (dias_encerramento between 0 and 60);
alter table public.aberturas_trimestre
  add column if not exists fechado_em timestamptz, add column if not exists fechado_por uuid references public.perfis(id),
  add column if not exists reaberto_em timestamptz, add column if not exists reaberto_por uuid references public.perfis(id);

create table if not exists public.trimestre_historico (
  id uuid primary key default gen_random_uuid(),
  abertura_id uuid not null references public.aberturas_trimestre(id) on delete cascade,
  acao text not null, motivo text, por uuid references public.perfis(id), em timestamptz not null default now());
alter table public.trimestre_historico enable row level security;
create policy th_ler on public.trimestre_historico for select to authenticated using (true);
grant select on public.trimestre_historico to authenticated;

create or replace function public.hoje_br() returns date language sql stable as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;

-- Estado de cada trimestre do ano para escola + turno
create or replace function public.estados_trimestre(p_escola uuid, p_ano int, p_turno text)
returns table(numero int, inicio date, fim date, limite date, estado text, abertura_id uuid)
language sql stable security definer set search_path = public as $$
  select t.numero, t.inicio, t.fim, t.fim + r.dias_encerramento, case
    when a.id is null or not a.iniciado then 'aguardando'
    when a.reaberto_em is not null and (a.fechado_em is null or a.reaberto_em > a.fechado_em) then 'aberto'
    when a.fechado_em is not null then 'fechado'
    when hoje_br() <= t.fim then 'aberto'
    when hoje_br() <= t.fim + r.dias_encerramento then 'encerramento'
    else 'fechado' end, a.id
  from escolas e join redes r on r.id = e.rede_id
  join trimestres t on t.rede_id = r.id and t.ano_letivo = p_ano
  left join aberturas_trimestre a on a.escola_id = e.id and a.ano_letivo = p_ano and a.trimestre = t.numero and a.turno = p_turno
  where e.id = p_escola order by t.numero $$;
grant execute on function public.estados_trimestre(uuid, int, text) to authenticated;

-- Quem pode alterar planos em cada estado
create or replace function public.checar_edicao_trimestre(p_turma uuid, p_ano int, p_tri int) returns void
language plpgsql security definer set search_path = public as $$
declare esc uuid; tur text; est text;
begin
  select escola_id, coalesce(turno, 'Matutino') into esc, tur from turmas where id = p_turma;
  select estado into est from estados_trimestre(esc, p_ano, tur) where numero = p_tri;
  if est is null or est = 'aguardando' then raise exception 'O %º trimestre ainda não foi aberto para o turno desta turma.', p_tri; end if;
  if est = 'fechado' then raise exception 'O %º trimestre está fechado: os planos ficam só para consulta e impressão.', p_tri; end if;
  if est = 'encerramento' and not (eh_admin() or eh_pedagogo_da(esc)) then raise exception 'O %º trimestre está em encerramento: só o pedagogo pode alterar.', p_tri; end if;
end $$;

create or replace function public.checar_trimestre_iniciado() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform checar_edicao_trimestre(new.turma_id, new.ano_letivo, new.trimestre); return new; end $$;

create or replace function public.checar_semanal_trimestre() returns trigger
language plpgsql security definer set search_path = public as $$
declare p planos_trimestrais;
begin
  select * into p from planos_trimestrais where id = new.plano_trimestral_id;
  if found then perform checar_edicao_trimestre(new.turma_id, p.ano_letivo, p.trimestre); end if;
  return new;
end $$;
drop trigger if exists checar_trimestre_semanal on public.planos_semanais;
create trigger checar_trimestre_semanal before insert or update on public.planos_semanais
  for each row execute function public.checar_semanal_trimestre();

-- Abertura só a partir da data de início do calendário (o admin pode antecipar para configuração e testes)
create or replace function public.checar_abertura() returns trigger
language plpgsql security definer set search_path = public as $$
declare ini date;
begin
  if new.iniciado and (tg_op = 'INSERT' or not old.iniciado) then
    select t.inicio into ini from escolas e join trimestres t on t.rede_id = e.rede_id and t.ano_letivo = new.ano_letivo and t.numero = new.trimestre where e.id = new.escola_id;
    if ini is not null and hoje_br() < ini and not eh_admin() then
      raise exception 'O %º trimestre só pode ser aberto a partir de %.', new.trimestre, to_char(ini, 'DD/MM/YYYY');
    end if;
  end if;
  return new;
end $$;
create or replace function public.historico_abertura() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.iniciado and (tg_op = 'INSERT' or not old.iniciado) then
    insert into trimestre_historico(abertura_id, acao, por) values (new.id, 'aberto', auth.uid());
  end if;
  return null;
end $$;
drop trigger if exists historico_abertura on public.aberturas_trimestre;
create trigger historico_abertura after insert or update on public.aberturas_trimestre
  for each row execute function public.historico_abertura();
drop trigger if exists checar_abertura on public.aberturas_trimestre;
create trigger checar_abertura before insert or update on public.aberturas_trimestre
  for each row execute function public.checar_abertura();

create or replace function public.fechar_trimestre(p_abertura uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a aberturas_trimestre;
begin
  select * into a from aberturas_trimestre where id = p_abertura;
  if not (eh_admin() or eh_pedagogo_da(a.escola_id)) then raise exception 'Só o pedagogo pode fechar o trimestre.'; end if;
  update aberturas_trimestre set fechado_em = now(), fechado_por = auth.uid() where id = p_abertura;
  insert into trimestre_historico(abertura_id, acao, por) values (p_abertura, 'fechado', auth.uid());
end $$;

create or replace function public.reabrir_trimestre(p_abertura uuid, p_motivo text) returns void
language plpgsql security definer set search_path = public as $$
declare a aberturas_trimestre;
begin
  select * into a from aberturas_trimestre where id = p_abertura;
  if not (eh_admin() or eh_pedagogo_da(a.escola_id)) then raise exception 'Só o pedagogo pode reabrir o trimestre.'; end if;
  if coalesce(trim(p_motivo), '') = '' then raise exception 'Informe o motivo da reabertura.'; end if;
  update aberturas_trimestre set reaberto_em = now(), reaberto_por = auth.uid() where id = p_abertura;
  insert into trimestre_historico(abertura_id, acao, motivo, por) values (p_abertura, 'reaberto', trim(p_motivo), auth.uid());
end $$;
grant execute on function public.fechar_trimestre(uuid), public.reabrir_trimestre(uuid, text) to authenticated;
