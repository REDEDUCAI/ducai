-- DUCAI 0078 (pedido do usuário, 21/12/2026): cada avaliação do trimestre tem UMA paralela (recuperação da pontuação dela).
-- A nota da paralela substitui a da avaliação principal só se for maior (nunca diminui; até o valor da avaliação).
-- Opção "Sem paralela": todos acima da média (60%) na avaliação principal.
-- Aviso ao pedagogo (e ao professor): paralela não aplicada em até 20 dias após a principal = sem notas da paralela
-- E sem a paralela marcada no plano semanal.
alter table public.notas_avaliacoes add column if not exists sem_paralela boolean not null default false;
alter table public.notas_avaliacoes add column if not exists paralela_data date;
alter table public.notas_avaliacoes add column if not exists paralela_metodo text;

create table if not exists public.notas_paralela (
  avaliacao_id uuid not null references public.notas_avaliacoes(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  nota numeric(5,2) not null check (nota >= 0),
  nao_fez boolean not null default false,
  atualizado_em timestamptz not null default now(),
  primary key (avaliacao_id, aluno_id)
);
alter table public.notas_paralela enable row level security;
drop policy if exists notas_par_ler on public.notas_paralela;
drop policy if exists notas_par_gerir on public.notas_paralela;
create policy notas_par_ler on public.notas_paralela for select to authenticated using (exists (select 1 from notas_avaliacoes a where a.id = avaliacao_id and le_diario(a.turma_id)));
create policy notas_par_gerir on public.notas_paralela for all to authenticated
  using (exists (select 1 from notas_avaliacoes a where a.id = avaliacao_id and escreve_diario(a.turma_id, a.componente_id)))
  with check (exists (select 1 from notas_avaliacoes a join alunos al on al.id = aluno_id and al.turma_id = a.turma_id where a.id = avaliacao_id and escreve_diario(a.turma_id, a.componente_id)));
grant select, insert, update, delete on public.notas_paralela to authenticated;

create or replace function public.notas_par_regras() returns trigger language plpgsql security definer set search_path = public as $$
declare av record;
begin
  select * into av from notas_avaliacoes where id = new.avaliacao_id;
  if av.sem_paralela then raise exception 'Esta avaliação está marcada como "sem paralela".'; end if;
  if new.nota > av.valor then raise exception 'A nota da paralela (%) passa do valor da avaliação (%).', new.nota, av.valor; end if;
  new.atualizado_em := now();
  return new;
end $$;
drop trigger if exists notas_par_regras on public.notas_paralela;
create trigger notas_par_regras before insert or update on public.notas_paralela for each row execute function public.notas_par_regras();

-- Diário fechado e ano encerrado também travam a paralela
create or replace function public.notas_trava() returns trigger language plpgsql security definer set search_path = public as $$
declare r record; t uuid; c uuid; ano int; tri int;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  if tg_table_name in ('notas_lancamentos', 'notas_paralela') then
    select turma_id, componente_id, ano_letivo, trimestre into t, c, ano, tri from notas_avaliacoes where id = r.avaliacao_id;
    if not found then return r; end if;
  else
    t := r.turma_id; c := r.componente_id; ano := r.ano_letivo; tri := r.trimestre;
  end if;
  if diario_travado(t, c, ano, tri) then raise exception 'O diário do %º trimestre está fechado. Peça ao pedagogo para desbloquear.', tri; end if;
  return r;
end $$;
drop trigger if exists notas_trava on public.notas_paralela;
create trigger notas_trava before insert or update or delete on public.notas_paralela for each row execute function public.notas_trava();
drop trigger if exists trava_ano on public.notas_paralela;
create trigger trava_ano before insert or update or delete on public.notas_paralela for each row execute function public.trava_ano('avaliacao_id', 'notas_avaliacoes');

-- Soma do trimestre com a nota efetiva (maior entre a avaliação e a sua paralela)
create or replace function public.soma_lancada(p_aluno uuid, p_turma uuid, p_comp uuid, p_ano int, p_tri int) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(greatest(l.nota, coalesce(p.nota, 0))), 0) from notas_lancamentos l join notas_avaliacoes a on a.id = l.avaliacao_id
    left join notas_paralela p on p.avaliacao_id = l.avaliacao_id and p.aluno_id = l.aluno_id
   where a.turma_id = p_turma and a.componente_id = p_comp and a.ano_letivo = p_ano and a.trimestre = p_tri and l.aluno_id = p_aluno
$$;

create or replace function public.alertas_diario() returns table (turma_id uuid, turma text, componente_id uuid, componente text, freq_baixa int, nota_baixa int)
language sql stable security definer set search_path = public as $$
  with pares as (
    select v.turma_id, v.componente_id from vinculos v where v.professor_id = auth.uid()
    union select turma_id, componente_id from notas_avaliacoes where gere_turma(turma_id)
    union select turma_id, componente_id from diario_aulas where gere_turma(turma_id)
  ),
  freq as (
    select p.turma_id, p.componente_id, al.id aluno_id, sum(a.aulas) aulas, coalesce(sum(f.faltas), 0) faltas
      from pares p join diario_aulas a on a.turma_id = p.turma_id and a.componente_id = p.componente_id
      join alunos al on al.turma_id = p.turma_id and al.ativo
      left join diario_faltas f on f.aula_id = a.id and f.aluno_id = al.id
     group by 1, 2, 3
  ),
  tri as (
    select p.turma_id, p.componente_id, l.aluno_id, av.trimestre, sum(greatest(l.nota, coalesce(pa.nota, 0))) soma, count(*) n,
           (select count(*) from notas_avaliacoes x where x.turma_id = p.turma_id and x.componente_id = p.componente_id and x.trimestre = av.trimestre and x.ano_letivo = av.ano_letivo) total_av
      from pares p join notas_avaliacoes av on av.turma_id = p.turma_id and av.componente_id = p.componente_id
      join notas_lancamentos l on l.avaliacao_id = av.id
      left join notas_paralela pa on pa.avaliacao_id = av.id and pa.aluno_id = l.aluno_id
     group by 1, 2, 3, 4, av.ano_letivo
  ),
  baixa as (
    select t.turma_id, t.componente_id, t.aluno_id from tri t
      left join notas_recuperacao r on r.turma_id = t.turma_id and r.componente_id = t.componente_id and r.trimestre = t.trimestre and r.aluno_id = t.aluno_id
     where t.n = t.total_av and greatest(t.soma, coalesce(r.nota, 0)) < pontos_trimestre(t.trimestre) * 0.6
  )
  select p.turma_id, tu.nome, p.componente_id, c.nome,
         (select count(*) from freq f where f.turma_id = p.turma_id and f.componente_id = p.componente_id and f.aulas > 0 and (f.aulas - f.faltas)::numeric / f.aulas < 0.75)::int,
         (select count(distinct b.aluno_id) from baixa b where b.turma_id = p.turma_id and b.componente_id = p.componente_id)::int
    from pares p join turmas tu on tu.id = p.turma_id join componentes c on c.id = p.componente_id
$$;
grant execute on function public.alertas_diario() to authenticated;

-- Paralelas pendentes: avaliação principal aplicada (com notas) há mais de 20 dias, sem "sem paralela",
-- sem nenhuma nota de paralela lançada e sem a paralela marcada no plano semanal (aula "🎯 Avaliação paralela" desta avaliação).
create or replace function public.paralelas_pendentes() returns table (turma_id uuid, turma text, componente_id uuid, componente text, avaliacao_id uuid, avaliacao text, aplicada_em date, dias int)
language sql stable security definer set search_path = public as $$
  select av.turma_id, t.nome, av.componente_id, c.nome, av.id, av.nome, d.dia, (current_date - d.dia)::int
    from notas_avaliacoes av
    join turmas t on t.id = av.turma_id and t.dono_id is null
    join componentes c on c.id = av.componente_id
    cross join lateral (select coalesce(av.data, (select min(l.atualizado_em)::date from notas_lancamentos l where l.avaliacao_id = av.id)) dia) d
   where not av.sem_paralela
     and (gere_turma(av.turma_id) or escreve_diario(av.turma_id, av.componente_id))
     and exists (select 1 from notas_lancamentos l where l.avaliacao_id = av.id)
     and d.dia is not null and current_date - d.dia > 20
     and not exists (select 1 from notas_paralela p where p.avaliacao_id = av.id)
     and not exists (select 1 from planos_semanais ps, jsonb_array_elements(coalesce(ps.aulas, '[]'::jsonb)) a
                      where ps.turma_id = av.turma_id and ps.componente_id = av.componente_id
                        and a->>'marca' = 'recuperacao_paralela' and lower(trim(a->>'marca_nome')) = lower(trim(av.nome)))
   order by d.dia
$$;
grant execute on function public.paralelas_pendentes() to authenticated;
select 'ok';
