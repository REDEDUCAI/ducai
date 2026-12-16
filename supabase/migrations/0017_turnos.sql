-- Abertura do trimestre por turno (vale para todas as turmas daquele turno) e turnos de trabalho do profissional
alter table public.aberturas_trimestre add column if not exists turno text not null default 'Matutino';
alter table public.aberturas_trimestre drop constraint if exists aberturas_trimestre_escola_id_ano_letivo_trimestre_key;
create unique index if not exists aberturas_trimestre_turno_unico on public.aberturas_trimestre (escola_id, ano_letivo, trimestre, turno);

alter table public.perfis add column if not exists turnos text[] not null default '{}';
alter table public.fichas_professores add column if not exists turnos text[] not null default '{}';
update public.perfis set turnos = '{Matutino}' where papel = 'admin' and cardinality(turnos) = 0;

create or replace function public.definir_turnos(usuario uuid, lista text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.eh_admin() or exists (select 1 from public.perfis p where p.id = usuario and public.eh_pedagogo_da(p.escola_id))) then
    raise exception 'Sem permissão para alterar este profissional.';
  end if;
  update public.perfis set turnos = lista where id = usuario;
end $$;
grant execute on function public.definir_turnos(uuid, text[]) to authenticated;

create or replace function public.checar_trimestre_iniciado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.aberturas_trimestre a join public.turmas t on t.escola_id = a.escola_id and a.turno = coalesce(t.turno, 'Matutino')
                 where t.id = new.turma_id and a.ano_letivo = new.ano_letivo and a.trimestre = new.trimestre and a.iniciado) then
    raise exception 'O %º trimestre ainda não foi aberto para o turno desta turma.', new.trimestre;
  end if;
  return new;
end $$;

-- Ficha leva os turnos ao perfil
create or replace function public.ligar_ficha() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.perfil_id is null then
    select id into new.perfil_id from public.perfis where lower(email) = lower(new.email) limit 1;
  end if;
  if new.perfil_id is not null then
    update public.perfis set
      disciplinas = case when cardinality(new.disciplinas) > 0 and cardinality(disciplinas) = 0 then new.disciplinas else disciplinas end,
      turnos = case when cardinality(new.turnos) > 0 then new.turnos else turnos end
    where id = new.perfil_id;
  end if;
  new.atualizado_em := now();
  return new;
end $$;

create or replace function public.ligar_perfil_ficha() returns trigger
language plpgsql security definer set search_path = public as $$
declare f public.fichas_professores;
begin
  select * into f from public.fichas_professores where lower(email) = lower(new.email) and perfil_id is null limit 1;
  if found then
    update public.fichas_professores set perfil_id = new.id where id = f.id;
    update public.perfis set funcao_solicitada = 'professor', escola_solicitada = coalesce(escola_solicitada, f.escola_id),
      disciplinas = case when cardinality(disciplinas) = 0 then f.disciplinas else disciplinas end,
      turnos = case when cardinality(turnos) = 0 then f.turnos else turnos end,
      nome = case when nome = '' then f.nome else nome end
    where id = new.id;
  end if;
  return new;
end $$;
