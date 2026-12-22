-- DUCAI 0240 (pedido do usuário, 22/12/2026): os avisos (post-its e sino) vêm em UMA consulta; o uso do banco passa a somar os arquivos.
-- security invoker: cada parte respeita as mesmas permissões (RLS) das consultas que o site fazia separadas.
create or replace function public.inicio_avisos(p_gestor boolean, p_admin boolean, p_secretaria boolean, p_escola uuid, p_ano int, p_email text)
returns jsonb language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'cadastros', case when p_admin then (select jsonb_agg(x order by x.criado_em) from
        (select id, nome, email, funcao_solicitada, escola_solicitada, modo_trabalho, criado_em from perfis where papel = 'pendente') x) end,
    'paraAprovar', case when p_gestor then (select jsonb_agg(jsonb_build_object('id', p.id, 'trimestre', p.trimestre, 'turmas_ids', p.turmas_ids, 'enviado_em', p.enviado_em,
          'observacao_pedagogo', p.observacao_pedagogo, 'habilidades', p.habilidades, 'avaliacoes', p.avaliacoes,
          'componentes', jsonb_build_object('nome', c.nome), 'perfis', jsonb_build_object('nome', pf.nome),
          'turmas', jsonb_build_object('nome', t.nome, 'pedagogo_id', t.pedagogo_id)) order by p.enviado_em)
        from planos_trimestrais p left join componentes c on c.id = p.componente_id left join perfis pf on pf.id = p.professor_id left join turmas t on t.id = p.turma_id
       where p.status = 'enviado') end,
    'meusPlanos', (select jsonb_agg(jsonb_build_object('id', p.id, 'status', p.status, 'trimestre', p.trimestre, 'devolvido_em', p.devolvido_em, 'aprovado_em', p.aprovado_em,
          'observacao_pedagogo', p.observacao_pedagogo, 'componentes', jsonb_build_object('nome', c.nome), 'turmas', jsonb_build_object('nome', t.nome)))
        from planos_trimestrais p left join componentes c on c.id = p.componente_id left join turmas t on t.id = p.turma_id
       where p.status in ('devolvido', 'aprovado') and p.professor_id = auth.uid()),
    'orienta', case when p_gestor then exists (select 1 from turmas where orientador_id = auth.uid()) end,
    'ocorrencias', case when p_gestor then (select jsonb_agg(jsonb_build_object('id', r.id, 'turmas', jsonb_build_object('escola_id', t.escola_id)))
        from registros_conduta r left join turmas t on t.id = r.turma_id
       where (r.tipo = 'discriminacao' or r.gravidade in ('grave', 'gravissima')) and r.ciente_em is null) end,
    'alertas', (select jsonb_agg(x) from alertas_diario() x),
    'inconsistencias', case when (p_gestor or p_secretaria) and p_escola is not null then (select jsonb_agg(x) from inconsistencias(p_escola, p_ano) x) end,
    'buscaAtiva', case when p_gestor or p_secretaria then busca_ativa_alertas() end,
    'paralelas', (select jsonb_agg(x) from paralelas_pendentes() x),
    'encaminhamentos', (select jsonb_agg(x) from (select id, professor_id, devolutiva, visto_professor, destino from encaminhamentos
       where devolutiva is null or (professor_id = auth.uid() and not visto_professor)) x),
    'docsNovos', (select jsonb_agg(x) from (select a.documento_id, jsonb_build_object('titulo', d.titulo) as documentos
        from documento_acessos a join documentos d on d.id = a.documento_id where a.email = lower(p_email) and a.visto_em is null limit 20) x))
$$;
revoke execute on function public.inicio_avisos(boolean, boolean, boolean, uuid, int, text) from public, anon;
grant execute on function public.inicio_avisos(boolean, boolean, boolean, uuid, int, text) to authenticated;

create or replace function public.uso_banco() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só a administração vê o uso do banco.'; end if;
  return jsonb_build_object('bytes', pg_database_size(current_database()), 'limite', 500 * 1024 * 1024::bigint,
    'arquivos', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects), 'limite_arquivos', 1024 * 1024 * 1024::bigint,
    'alunos', (select count(*) from alunos where ativo));
end $$;
