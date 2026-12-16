-- DUCAI 0022: turma própria do professor (uso individual), em qualquer escola (avulsa ou institucional)
alter table public.turmas add column if not exists dono_id uuid references public.perfis(id) on delete cascade;
alter table public.turmas drop constraint if exists turmas_escola_id_ano_letivo_nome_key;
create unique index if not exists turmas_rede_nome on public.turmas (escola_id, ano_letivo, nome) where dono_id is null;
create unique index if not exists turmas_dono_nome on public.turmas (dono_id, escola_id, ano_letivo, nome) where dono_id is not null;

-- Turma da rede: escola/pedagogo/admin. Turma própria: só o dono (privada).
drop policy if exists turmas_ler on public.turmas;
create policy turmas_ler on public.turmas for select to authenticated
  using ((dono_id is null and (escola_id = public.minha_escola() or public.eh_admin())) or dono_id = auth.uid());
drop policy if exists turmas_gerir on public.turmas;
create policy turmas_gerir on public.turmas for all to authenticated
  using (dono_id is null and (public.eh_pedagogo_da(escola_id) or public.eh_admin()))
  with check (dono_id is null and (public.eh_pedagogo_da(escola_id) or public.eh_admin()));
create policy turmas_dono on public.turmas for all to authenticated
  using (dono_id = auth.uid()) with check (dono_id = auth.uid() and escola_id = public.minha_escola());

create policy vinculos_dono on public.vinculos for all to authenticated
  using (professor_id = auth.uid() and exists (select 1 from public.turmas t where t.id = turma_id and t.dono_id = auth.uid()))
  with check (professor_id = auth.uid() and exists (select 1 from public.turmas t where t.id = turma_id and t.dono_id = auth.uid()));

-- Pedagogo/admin não gerem turmas próprias de professores
create or replace function public.gere_turma(turma uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.turmas t where t.id = turma and t.dono_id is null and (public.eh_admin() or public.eh_pedagogo_da(t.escola_id)))
$$;

-- Turma própria e escola avulsa: sem controle de trimestre
create or replace function public.checar_edicao_trimestre(p_turma uuid, p_ano int, p_tri int) returns void
language plpgsql security definer set search_path = public as $$
declare esc uuid; tur text; est text; md text; dono uuid;
begin
  select t.escola_id, coalesce(t.turno, 'Matutino'), e.modo, t.dono_id into esc, tur, md, dono from turmas t join escolas e on e.id = t.escola_id where t.id = p_turma;
  if md = 'avulsa' or dono is not null then return; end if;
  select estado into est from estados_trimestre(esc, p_ano, tur) where numero = p_tri;
  if est is null or est = 'aguardando' then raise exception 'O %º trimestre ainda não foi aberto para o turno desta turma.', p_tri; end if;
  if est = 'fechado' then raise exception 'O %º trimestre está fechado: os planos ficam só para consulta e impressão.', p_tri; end if;
  if est = 'encerramento' and not (eh_admin() or eh_pedagogo_da(esc)) then raise exception 'O %º trimestre está em encerramento: só o pedagogo pode alterar.', p_tri; end if;
end $$;
