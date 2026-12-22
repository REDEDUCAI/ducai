-- DUCAI 0091 (correção do usuário, 22/12/2026): quem prepara o PEI e acompanha o aluno é o(a) Professor(a) Colaborativo(a) do AEE, não o da sala de recursos.
-- Vê também os dados da família e de saúde, só dos alunos indicados pelo pedagogo. O cargo "sala de recursos" (Regimento Comum) continua na estrutura, sem acesso ao PEI.
insert into public.cargos_modelo (tipo_rede, codigo, nome, setor, nivel, aprova_planos, ordem)
values ('municipal', 'professor_colaborativo', 'Professor(a) Colaborativo(a) do AEE', 'Docência', 'docente', false, 7) on conflict do nothing;
insert into public.escola_cargos (escola_id, codigo, nome, setor, nivel, aprova_planos, ordem)
select c.escola_id, 'professor_colaborativo', 'Professor(a) Colaborativo(a) do AEE', 'Docência', 'docente', false, 7 from public.escola_cargos c where c.codigo = 'professor_sala_recursos' on conflict do nothing;

do $do$
declare r record; d text;
begin
  for r in select * from (values
    (1, 'atende_pei(uuid)', 'professor_sala_recursos', 'professor_colaborativo'),
    (2, 'pei_professores_aee(uuid)', 'professor_sala_recursos', 'professor_colaborativo'),
    (3, 'definir_aee(uuid,uuid)', 'indica o professor da sala de recursos', 'indica o(a) Professor(a) Colaborativo(a) do AEE'),
    (4, 'definir_aee(uuid,uuid)', 'Este professor não está na sala de recursos desta escola', 'Esta pessoa não é Professor(a) Colaborativo(a) do AEE desta escola'),
    (5, 'salvar_pei(uuid,int,int,jsonb)', 'a secretaria e a educação especial registram', 'a secretaria e o(a) Professor(a) Colaborativo(a) do AEE registram')
  ) x(n, f, de, para) order by n loop
    d := pg_get_functiondef(('public.' || r.f)::regprocedure);
    if strpos(d, r.de) = 0 then raise exception 'Trecho % não encontrado em %.', r.n, r.f; end if;
    execute replace(d, r.de, r.para);
  end loop;
end $do$;
select 'ok' resultado;
