-- Prazo da paralela: 15 dias após a avaliação principal (pedido do usuário, 21/12/2026; antes 20).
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
     and d.dia is not null and current_date - d.dia > 15
     and not exists (select 1 from notas_paralela p where p.avaliacao_id = av.id)
     and not exists (select 1 from planos_semanais ps, jsonb_array_elements(coalesce(ps.aulas, '[]'::jsonb)) a
                      where ps.turma_id = av.turma_id and ps.componente_id = av.componente_id
                        and a->>'marca' = 'recuperacao_paralela' and lower(trim(a->>'marca_nome')) = lower(trim(av.nome)))
   order by d.dia
$$;
grant execute on function public.paralelas_pendentes() to authenticated;
select 'ok' resultado;
