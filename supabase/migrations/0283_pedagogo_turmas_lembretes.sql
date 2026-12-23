-- DUCAI 0283 (pedido do usuário, 23/12/2026, após o teste do perfil de pedagogo).
-- 1) Na rede, o pedagogo só inclui/altera aluno e vincula/remove professor nas turmas que supervisiona.
--    Secretaria escolar e administração continuam podendo. Conta Pessoal não muda (políticas *_dono).
create or replace function public.gere_matricula_turma(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null
    and (eh_admin() or tem_nivel(t.escola_id, array['secretaria']) or (t.pedagogo_id = auth.uid() and eh_pedagogo_da(t.escola_id))))
$$;
revoke execute on function public.gere_matricula_turma(uuid) from public, anon;
grant execute on function public.gere_matricula_turma(uuid) to authenticated;
alter policy alunos_gerir on public.alunos using (public.gere_matricula_turma(turma_id)) with check (public.gere_matricula_turma(turma_id));
alter policy vinculos_gerir on public.vinculos
  using (public.eh_admin() or public.gere_matricula_turma(turma_id))
  with check (public.eh_admin() or public.gere_matricula_turma(turma_id));
drop policy if exists vinculos_secretaria_ler on public.vinculos;
create policy vinculos_secretaria_ler on public.vinculos for select to authenticated using (public.gere_matricula_turma(turma_id));

-- 2) Turmas de teste (nome com "teste") fora do painel da rede e dos avisos da escola.
do $$
declare d text; n text;
begin
  for n in select unnest(array['inconsistencias', 'painel_rede']) loop
    select pg_get_functiondef(p.oid) into d from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = n;
    if position('t.ano_letivo = p_ano' in d) = 0 then raise exception 'Função % mudou: revisar o filtro de turmas de teste.', n; end if;
    execute replace(d, 't.ano_letivo = p_ano', 't.ano_letivo = p_ano and t.nome not ilike ''%teste%''');
  end loop;
end $$;

-- 3) Lembrete do pedagogo ao professor (aparece no sino do professor). Um por dia para cada turma e disciplina.
create table public.lembretes (
  id uuid primary key default gen_random_uuid(),
  professor_id uuid not null references public.perfis(id) on delete cascade,
  turma_id uuid not null references public.turmas(id) on delete cascade,
  componente_id uuid not null references public.componentes(id) on delete cascade,
  autor_id uuid not null default auth.uid() references public.perfis(id) on delete cascade,
  texto text not null check (length(texto) between 1 and 1000),
  dia date not null default public.hoje_br(),
  criado_em timestamptz not null default now(),
  visto_em timestamptz,
  unique (professor_id, turma_id, componente_id, dia)
);
alter table public.lembretes enable row level security;
revoke all on public.lembretes from anon, authenticated;
grant select, insert on public.lembretes to authenticated;
grant update (visto_em) on public.lembretes to authenticated;
create policy lembretes_ler on public.lembretes for select to authenticated using (professor_id = auth.uid() or autor_id = auth.uid());
create policy lembretes_enviar on public.lembretes for insert to authenticated with check (
  autor_id = auth.uid() and public.gere_turma(turma_id)
  and (public.eh_admin() or exists (select 1 from public.turmas t where t.id = turma_id and t.pedagogo_id = auth.uid()))
  and exists (select 1 from public.vinculos v where v.turma_id = lembretes.turma_id and v.componente_id = lembretes.componente_id and v.professor_id = lembretes.professor_id));
create policy lembretes_ver on public.lembretes for update to authenticated using (professor_id = auth.uid()) with check (professor_id = auth.uid());

-- 4) Criar (e apagar) turma da rede: só a secretaria escolar e a administração (decisão do usuário, 23/12/2026).
--    Apagar entra junto porque levaria os alunos da turma, contornando a trava do item 1.
drop policy if exists turmas_secretaria_criar on public.turmas;
create policy turmas_secretaria_criar on public.turmas for insert to authenticated
  with check (dono_id is null and public.tem_nivel(escola_id, array['secretaria']));
create policy turmas_criar_so_secretaria on public.turmas as restrictive for insert to authenticated
  with check (dono_id is not null or public.eh_admin() or public.tem_nivel(escola_id, array['secretaria']));
create policy turmas_apagar_so_secretaria on public.turmas as restrictive for delete to authenticated
  using (dono_id is not null or public.eh_admin() or public.tem_nivel(escola_id, array['secretaria']));
