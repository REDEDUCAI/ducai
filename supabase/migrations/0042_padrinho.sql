-- Nota 10: padrinho da turma (professor que motiva e dá devolutivas aos alunos)
alter table public.turmas add column if not exists padrinho_id uuid references public.perfis(id) on delete set null;

create or replace function public.atua_na_turma(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select gere_turma(p_turma) or exists (select 1 from vinculos v where v.turma_id = p_turma and v.professor_id = auth.uid())
    or exists (select 1 from turmas where id = p_turma and (dono_id = auth.uid() or padrinho_id = auth.uid()))
$$;

create or replace function public.definir_padrinho(p_turma uuid, p_padrinho uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not gere_turma(p_turma) then raise exception 'Só o pedagogo ou o administrador define o padrinho.'; end if;
  update turmas set padrinho_id = p_padrinho where id = p_turma;
end $$;
grant execute on function public.definir_padrinho(uuid, uuid) to authenticated;

create table if not exists public.devolutivas (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  aluno_id uuid references public.alunos(id) on delete cascade,
  texto text not null check (length(trim(texto)) > 0),
  autor_id uuid not null default auth.uid() references public.perfis(id),
  criado_em timestamptz not null default now());
alter table public.devolutivas enable row level security;
drop policy if exists devolutivas_ler on public.devolutivas;
drop policy if exists devolutivas_criar on public.devolutivas;
drop policy if exists devolutivas_apagar on public.devolutivas;
create policy devolutivas_ler on public.devolutivas for select to authenticated using (public.atua_na_turma(turma_id));
create policy devolutivas_criar on public.devolutivas for insert to authenticated with check (autor_id = auth.uid() and public.atua_na_turma(turma_id));
create policy devolutivas_apagar on public.devolutivas for delete to authenticated using (autor_id = auth.uid() or public.gere_turma(turma_id));
grant select, insert, delete on public.devolutivas to authenticated;
select 'ok' resultado;
