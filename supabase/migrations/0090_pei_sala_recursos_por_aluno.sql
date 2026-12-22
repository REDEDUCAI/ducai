-- DUCAI 0090 (decisão do usuário, 22/12/2026): o professor da sala de recursos acessa só o PEI dos alunos que ele atende.
-- O pedagogo indica o professor de cada aluno, edita o PEI enviado, deixa sugestões por seção e aprova ou devolve.
create table if not exists public.alunos_aee (
  aluno_id uuid primary key references public.alunos(id) on delete cascade,
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  definido_por uuid references public.perfis(id) on delete set null,
  definido_em timestamptz not null default now()
);
alter table public.alunos_aee enable row level security;
revoke all on public.alunos_aee from anon, authenticated;

create or replace function public.atende_pei(p_aluno uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from alunos_aee x join alunos a on a.id = x.aluno_id join turmas t on t.id = a.turma_id and t.dono_id is null
                  join lotacoes l on l.escola_id = t.escola_id and l.perfil_id = x.perfil_id and l.cargo = 'professor_sala_recursos'
                  join escola_cargos c on c.escola_id = l.escola_id and c.codigo = l.cargo and c.ativo
                 where x.aluno_id = p_aluno and x.perfil_id = auth.uid())
$$;
create or replace function public.pei_familia(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select gere_turma(p_turma) or exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null and tem_nivel(t.escola_id, array['secretaria']))
$$;

-- Pedagogo da escola: indica o professor da sala de recursos, edita o PEI enviado, sugere, aprova e devolve
create or replace function public.pei_pedagogo(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from turmas t where t.id = p_turma and t.dono_id is null
    and (eh_admin() or (meu_papel() = 'pedagogo' and minha_escola() = t.escola_id) or tem_nivel(t.escola_id, array['pedagogico'])))
$$;

-- Ajusta as funções da 0089 trecho a trecho; se algum trecho não existir, nada é aplicado
do $do$
declare r record; d text;
begin
  for r in select * from (values
    (1, 'abrir_educacao_especial(uuid,int,int)', 'pei_familia(tu)', '(pei_familia(tu) or atende_pei(p_aluno))'),
    (2, 'abrir_educacao_especial(uuid,int,int)', 'educacao_especial_da(tu)', 'atende_pei(p_aluno)'),
    (3, 'abrir_educacao_especial(uuid,int,int)', '''gestor'', gestor)', '''gestor'', gestor, ''pedagogo'', pei_pedagogo(tu), ''aee'', (select perfil_id from alunos_aee where aluno_id = p_aluno))'),
    (4, 'salvar_pei(uuid,int,int,jsonb)', 'pei_familia(tu)', '(pei_familia(tu) or atende_pei(p_aluno))'),
    (5, 'salvar_pei(uuid,int,int,jsonb)', 'educacao_especial_da(tu)', 'atende_pei(p_aluno)'),
    (6, 'salvar_pei(uuid,int,int,jsonb)', 'not gere_turma(tu)', 'not pei_pedagogo(tu)'),
    (7, 'salvar_pei(uuid,int,int,jsonb)', '  select status into st', '  if not pei_pedagogo(tu) and exists (select 1 from jsonb_object_keys(p_campos) k where k like ''sug\_%'') then raise exception ''Só o pedagogo registra sugestões.''; end if;' || chr(10) || '  select status into st'),
    (8, 'mudar_status_pei(uuid,int,int,text,text)', 'educacao_especial_da(tu)', 'atende_pei(p_aluno)'),
    (9, 'mudar_status_pei(uuid,int,int,text,text)', 'not gere_turma(tu)', 'not pei_pedagogo(tu)'),
    (10, 'mudar_status_pei(uuid,int,int,text,text)', 'Só o pedagogo ou a direção aprova', 'Só o pedagogo aprova'),
    (11, 'mudar_status_pei(uuid,int,int,text,text)', 'coalesce(trim(p_observacao), '''') = '''' then', 'coalesce(trim(p_observacao), '''') = '''' and not exists (select 1 from alunos_pei x, jsonb_each_text(x.dados) k where x.aluno_id = p_aluno and x.ano_letivo = p_ano and x.semestre = p_semestre and k.key like ''sug\_%'' and trim(k.value) <> '''') then'),
    (12, 'mudar_status_pei(uuid,int,int,text,text)', 'Escreva as observações de ajuste', 'Escreva uma observação ou uma sugestão'),
    (13, 'pei_cadastro(uuid)', '(select string_agg(p.nome, '', '' order by p.nome) from lotacoes l join perfis p on p.id = l.perfil_id where l.escola_id = s.id and l.cargo = ''professor_sala_recursos'')',
         '(select p.nome from alunos_aee x join perfis p on p.id = x.perfil_id where x.aluno_id = a.id)')
  ) x(n, f, de, para) order by n loop
    d := pg_get_functiondef(('public.' || r.f)::regprocedure);
    if strpos(d, r.de) = 0 then raise exception 'Trecho % não encontrado em %.', r.n, r.f; end if;
    execute replace(d, r.de, r.para);
  end loop;
end $do$;

create or replace function public.pei_turmas(p_ano int) returns table (id uuid, nome text, serie text, turno text, pedagogo_id uuid, escola_id uuid, escola text, aguardando int) language sql stable security definer set search_path = public as $$
  select t.id, t.nome, t.serie, t.turno, t.pedagogo_id, t.escola_id, s.nome,
         (select count(*)::int from alunos a join alunos_pei x on x.aluno_id = a.id and x.ano_letivo = p_ano and x.status = 'enviado' where a.turma_id = t.id and a.ativo and (le_diario(t.id) or atende_pei(a.id)))
    from turmas t join escolas s on s.id = t.escola_id
   where t.dono_id is null and t.ano_letivo = p_ano and t.liberada and (le_diario(t.id) or exists (select 1 from alunos a where a.turma_id = t.id and a.ativo and atende_pei(a.id))) order by t.nome
$$;
create or replace function public.pei_alunos(p_turma uuid, p_ano int) returns table (id uuid, numero int, nome text, sem1 text, sem2 text) language sql stable security definer set search_path = public as $$
  select a.id, a.numero::int, a.nome,
      (select x.status from alunos_pei x where x.aluno_id = a.id and x.ano_letivo = p_ano and x.semestre = 1),
      (select x.status from alunos_pei x where x.aluno_id = a.id and x.ano_letivo = p_ano and x.semestre = 2)
    from alunos a where a.turma_id = p_turma and a.ativo and (le_diario(p_turma) or atende_pei(a.id)) order by a.numero
$$;
drop function if exists public.educacao_especial_da(uuid);

-- Professores da sala de recursos da escola (para indicar) e a indicação
create or replace function public.pei_professores_aee(p_turma uuid) returns table (id uuid, nome text) language sql stable security definer set search_path = public as $$
  select p.id, p.nome from turmas t join lotacoes l on l.escola_id = t.escola_id and l.cargo = 'professor_sala_recursos' join perfis p on p.id = l.perfil_id
   where t.id = p_turma and pei_pedagogo(p_turma) order by p.nome
$$;
create or replace function public.definir_aee(p_aluno uuid, p_perfil uuid) returns void language plpgsql security definer set search_path = public as $$
declare tu uuid;
begin
  select turma_id into tu from alunos where id = p_aluno;
  if tu is null or not pei_pedagogo(tu) then raise exception 'Só o pedagogo indica o professor da sala de recursos.'; end if;
  if p_perfil is null then delete from alunos_aee where aluno_id = p_aluno; return; end if;
  if not exists (select 1 from pei_professores_aee(tu) x where x.id = p_perfil) then raise exception 'Este professor não está na sala de recursos desta escola.'; end if;
  insert into alunos_aee (aluno_id, perfil_id, definido_por) values (p_aluno, p_perfil, auth.uid())
  on conflict (aluno_id) do update set perfil_id = excluded.perfil_id, definido_por = excluded.definido_por, definido_em = now();
end $$;
revoke execute on function public.atende_pei(uuid), public.pei_familia(uuid), public.pei_pedagogo(uuid) from public, anon, authenticated;
revoke execute on function public.pei_professores_aee(uuid), public.definir_aee(uuid, uuid) from public, anon;
grant execute on function public.pei_professores_aee(uuid), public.definir_aee(uuid, uuid) to authenticated;
select 'ok' resultado;
