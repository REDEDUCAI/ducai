-- DUCAI 0322 (pedido do usuário, 25/12/2026): baixar os próprios dados, avisos e exclusão 60 dias após o fim do plano pago.
-- A rotina nasce DESLIGADA (planos_config.exclusao = false): não avisa nem apaga nada até a administração ligar.
alter table public.planos_config add column if not exists exclusao boolean not null default false;
create table if not exists public.avisos_exclusao (
  perfil_id uuid not null references public.perfis(id) on delete cascade, ate date not null,
  tipo text not null check (tipo in ('30', '7', 'excluido')), em timestamptz not null default now(), primary key (perfil_id, ate, tipo));
alter table public.avisos_exclusao enable row level security;
revoke all on public.avisos_exclusao from anon, authenticated;

-- Tudo o que é da pessoa: as turmas próprias (e o que está ligado a elas) e os materiais pessoais.
-- As tabelas ligadas a turma, aluno, prova ou avaliação entram sozinhas, inclusive as que forem criadas depois.
create or replace function public.meus_dados() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare eu uuid := auth.uid(); r jsonb; x record; q jsonb; turmas_ uuid[]; alunos_ uuid[]; provas_ uuid[]; avals_ uuid[];
begin
  if eu is null then raise exception 'Entre na sua conta.'; end if;
  turmas_ := array(select id from turmas where dono_id = eu);
  alunos_ := array(select id from alunos where turma_id = any(turmas_));
  provas_ := array(select id from provas where turma_id = any(turmas_));
  avals_ := array(select id from notas_avaliacoes where turma_id = any(turmas_));
  r := jsonb_build_object('gerado_em', now(),
    'conta', (select jsonb_build_object('nome', nome, 'email', email) from perfis where id = eu),
    'turmas', coalesce((select jsonb_agg(to_jsonb(t)) from turmas t where dono_id = eu), '[]'));
  for x in select c.table_name as tab, (array_agg(c.column_name::text order by array_position(array['turma_id', 'prova_id', 'aluno_id', 'avaliacao_id'], c.column_name::text)))[1] as col
      from information_schema.columns c join information_schema.tables i using (table_schema, table_name)
      where c.table_schema = 'public' and i.table_type = 'BASE TABLE' and c.column_name in ('turma_id', 'prova_id', 'aluno_id', 'avaliacao_id') and c.table_name <> 'turmas'
      group by c.table_name order by c.table_name loop
    execute format('select jsonb_agg(to_jsonb(t)) from public.%I t where t.%I = any($1)', x.tab, x.col) into q
      using case x.col when 'turma_id' then turmas_ when 'prova_id' then provas_ when 'aluno_id' then alunos_ else avals_ end;
    if q is not null then r := r || jsonb_build_object(x.tab, q); end if;
  end loop;
  return r || jsonb_build_object(
    'documentos', coalesce((select jsonb_agg(to_jsonb(t)) from documentos t where dono_id = eu), '[]'),
    'documento_pastas', coalesce((select jsonb_agg(to_jsonb(t)) from documento_pastas t where dono_id = eu), '[]'),
    'documento_imagens', coalesce((select jsonb_agg(to_jsonb(i)) from documento_imagens i join documentos d on d.id = i.documento_id where d.dono_id = eu), '[]'),
    'atividades_da_sala', coalesce((select jsonb_agg(to_jsonb(t)) from sala_atividades t where autor_id = eu), '[]'),
    'compromissos', coalesce((select jsonb_agg(to_jsonb(t)) from compromissos t where perfil_id = eu), '[]'),
    'plano_pago', (select to_jsonb(a) - 'definida_por' from assinaturas a where perfil_id = eu),
    'pagamentos', coalesce((select jsonb_agg(to_jsonb(t) - 'id_externo') from pagamentos t where perfil_id = eu), '[]'));
end $$;

-- Apaga só o que passa do plano Grátis (tabela de Planos e acessos; vazio = sem limite). Turma acima do limite é ARQUIVADA
-- (arquivadas não têm limite). Quem tem vínculo com rede não perde os materiais pessoais, que a rede também usa.
create or replace function public.excluir_excedente(p_perfil uuid) returns void language plpgsql security definer set search_path = public as $$
declare t record; escolas_ uuid[] := '{}'; n int := 0; lim_t int; lim_e int; lim int; minhas uuid[]; rede boolean;
  gratis_ jsonb := (select jsonb_object_agg(recurso, gratis) from planos_limites);
begin
  lim_t := (gratis_ ->> 'turmas')::int; lim_e := (gratis_ ->> 'escolas')::int;
  for t in select id, escola_id from turmas where dono_id = p_perfil and not arquivada order by criado_em desc, id loop
    if (lim_t is null or n < lim_t) and (lim_e is null or t.escola_id = any(escolas_) or cardinality(escolas_) < lim_e) then
      n := n + 1; if not t.escola_id = any(escolas_) then escolas_ := escolas_ || t.escola_id; end if;
    else update turmas set arquivada = true where id = t.id; end if;
  end loop;
  minhas := array(select id from turmas where dono_id = p_perfil);
  lim := (gratis_ ->> 'provas_turma_trimestre')::int;
  if lim is not null then
    delete from provas where id in (select id from (select id, row_number() over (partition by turma_id, trimestre order by criado_em desc, id) k
      from provas where turma_id = any(minhas)) x where k > lim);
  end if;
  if (gratis_ ->> 'conquistas')::int = 0 then delete from turma_atividades where turma_id = any(minhas); end if;
  if (gratis_ ->> 'evidencias')::int = 0 then delete from evidencias where turma_id = any(minhas); end if;
  if (gratis_ ->> 'recomposicao')::int = 0 then delete from intervencoes where turma_id = any(minhas); end if;
  if (gratis_ ->> 'coerencia')::int = 0 then delete from coerencia_decisoes where turma_id = any(minhas); end if;
  rede := exists (select 1 from perfis p left join escolas e on e.id = p.escola_id where p.id = p_perfil and p.escola_id is not null and e.modo is distinct from 'avulsa')
    or exists (select 1 from semed_membros where perfil_id = p_perfil);
  if rede then return; end if;
  lim := (gratis_ ->> 'sala_atividades')::int;
  if lim is not null then
    delete from sala_atividades where id in (select id from sala_atividades where autor_id = p_perfil and not modelo order by atualizado_em desc, id offset lim);
  end if;
  if (gratis_ ->> 'documentos')::int = 0 then
    delete from documentos where dono_id = p_perfil;
    delete from documento_pastas where dono_id = p_perfil;
  end if;
end $$;

-- Passo diário: apaga o que venceu (só depois dos dois avisos) e devolve os avisos a enviar.
-- Vale só para quem pagou: plano dado pela administração nunca leva à exclusão.
create or replace function public.rotina_planos() returns table (perfil_id uuid, email text, nome text, tipo text, ate date, excluir_em date)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; v record;
begin
  if not coalesce((select exclusao from planos_config), false) then return; end if;
  for v in select a.perfil_id, a.ate from assinaturas a
      where a.ate <= hoje - 60 and exists (select 1 from pagamentos p join pagamentos_confirmados c on c.pedido_id = p.id where p.perfil_id = a.perfil_id)
        and exists (select 1 from avisos_exclusao x where x.perfil_id = a.perfil_id and x.ate = a.ate and x.tipo = '7' and x.em <= now() - interval '7 days')
        and not exists (select 1 from avisos_exclusao x where x.perfil_id = a.perfil_id and x.ate = a.ate and x.tipo = 'excluido') loop
    perform excluir_excedente(v.perfil_id);
    insert into avisos_exclusao (perfil_id, ate, tipo) values (v.perfil_id, v.ate, 'excluido');
  end loop;
  return query
    with venc as (select a.perfil_id, a.ate from assinaturas a
      where a.ate <= hoje - 30 and exists (select 1 from pagamentos p join pagamentos_confirmados c on c.pedido_id = p.id where p.perfil_id = a.perfil_id)),
    pend as (
      select v.perfil_id, v.ate, '30'::text as tipo, greatest(v.ate + 60, hoje + 30) as excluir_em from venc v
        where not exists (select 1 from avisos_exclusao x where x.perfil_id = v.perfil_id and x.ate = v.ate and x.tipo = '30')
      union all
      select v.perfil_id, v.ate, '7', greatest(v.ate + 60, hoje + 7) from venc v
        where exists (select 1 from avisos_exclusao x where x.perfil_id = v.perfil_id and x.ate = v.ate and x.tipo = '30' and x.em <= now() - interval '23 days')
          and not exists (select 1 from avisos_exclusao x where x.perfil_id = v.perfil_id and x.ate = v.ate and x.tipo = '7'))
    select d.perfil_id, p.email, p.nome, d.tipo, d.ate, d.excluir_em from pend d join perfis p on p.id = d.perfil_id;
end $$;

-- Marca o aviso antes do envio (dois pedidos ao mesmo tempo não mandam dois e-mails); desfaz se o envio falhar
create or replace function public.marcar_aviso(p_perfil uuid, p_ate date, p_tipo text, p_enviado boolean default true) returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_enviado then insert into avisos_exclusao (perfil_id, ate, tipo) values (p_perfil, p_ate, p_tipo) on conflict do nothing;
  else delete from avisos_exclusao where perfil_id = p_perfil and ate = p_ate and tipo = p_tipo; end if;
  get diagnostics n = row_count; return n > 0;
end $$;

create or replace function public.ligar_exclusao(p_ligar boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só a administração.'; end if;
  update planos_config set exclusao = p_ligar, alterado_em = now(), alterado_por = auth.uid() where id;
end $$;

revoke execute on function public.meus_dados(), public.excluir_excedente(uuid), public.rotina_planos(), public.marcar_aviso(uuid, date, text, boolean), public.ligar_exclusao(boolean) from public, anon, authenticated;
grant execute on function public.meus_dados(), public.ligar_exclusao(boolean) to authenticated;
grant execute on function public.rotina_planos(), public.marcar_aviso(uuid, date, text, boolean) to service_role;

-- Uma vez por dia (8h de Brasília). Sem pg_cron/pg_net (ambiente de teste), nada é agendado.
do $$ begin
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  perform cron.schedule('ducai-rotina-planos', '0 11 * * *', $job$ select net.http_post(url := 'https://cocbkbgskgvszsykxeds.supabase.co/functions/v1/pagamentos', body := '{"acao":"rotina"}'::jsonb) $job$);
exception when others then raise notice 'Rotina diária não agendada: %', sqlerrm; end $$;
select 'ok' as resultado;
