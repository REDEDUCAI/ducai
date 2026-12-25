-- DUCAI 0341 (pedido do usuário, 25/12/2026): inscrição de Tester pelo site, busca de convite por município,
-- contador de vagas e exclusão da própria conta. Não abre programas nem venda. Aditiva.
create table if not exists public.inscricoes_tester (
  id uuid primary key default gen_random_uuid(), nome text not null, email text not null unique,
  uf text not null, municipio text not null, aceite_em timestamptz not null default now());
alter table public.inscricoes_tester enable row level security;
revoke all on public.inscricoes_tester from anon, authenticated;
-- Questão aprovada, compartilhada ou usada em prova de outra pessoa continua, sem o nome de quem saiu
alter table public.questoes alter column autor_id drop not null;
alter table public.programas add column if not exists inscricoes boolean not null default true; -- recebe inscrições pelo site
alter table public.participantes add column if not exists convite_uf text;
alter table public.participantes add column if not exists convite_municipio text;
alter table public.participantes add column if not exists convite_contato text; -- preenchido = aparece na busca

-- Contador público
create or replace function public.vagas_programas() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_agg(jsonb_build_object('codigo', p.codigo, 'nome', p.nome, 'vagas', p.vagas, 'aberto', p.aberto, 'inscricoes', p.inscricoes,
    'restantes', greatest(0, p.vagas - (select count(*) from participantes x where x.programa = p.codigo))) order by p.vagas) from programas p
$$;

-- A resposta é a mesma para e-mail novo ou repetido (não revela quem já se inscreveu)
create or replace function public.inscrever_tester(p_nome text, p_email text, p_uf text, p_municipio text, p_aceite boolean) returns text language plpgsql security definer set search_path = public as $$
declare v_email text := lower(trim(p_email)); v_nome text := trim(p_nome); v_mun text := trim(p_municipio);
begin
  if not coalesce((select inscricoes from programas where codigo = 'tester'), false) then raise exception 'As inscrições estão encerradas.'; end if;
  if p_aceite is not true then raise exception 'É preciso concordar com o uso dos dados.'; end if;
  if coalesce(length(v_nome), 0) not between 3 and 120 or coalesce(length(v_email), 0) > 160 or coalesce(v_email, '') !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
     or coalesce(p_uf, '') !~ '^[A-Z]{2}$' or coalesce(length(v_mun), 0) not between 2 and 80 then raise exception 'Confira os campos preenchidos.'; end if;
  if (select count(*) from inscricoes_tester where aceite_em > now() - interval '1 hour') >= 60
     or (select count(*) from inscricoes_tester) >= 5000 then raise exception 'Muitas inscrições no momento. Tente mais tarde.'; end if;
  insert into inscricoes_tester (nome, email, uf, municipio) values (v_nome, v_email, p_uf, v_mun) on conflict (email) do nothing;
  return 'ok';
end $$;

-- Só aparece quem é Tester, pediu para aparecer e ainda tem Passe livre
create or replace function public.buscar_convites(p_uf text, p_municipio text) returns table (nome text, contato text) language sql stable security definer set search_path = public as $$
  select p.nome, x.convite_contato from participantes x join perfis p on p.id = x.perfil_id join programas g on g.codigo = 'fundador'
  where x.programa = 'tester' and x.convite_contato is not null and x.convite_uf = p_uf and lower(x.convite_municipio) = lower(trim(p_municipio))
    and exists (select 1 from passes s where s.tester_id = x.perfil_id and s.usado_em is null and s.revogado_em is null)
    and g.aberto and (select count(*) from participantes y where y.programa = 'fundador') < g.vagas
  order by random() limit 20
$$;
create or replace function public.publicar_convite(p_uf text, p_municipio text, p_contato text) returns void language plpgsql security definer set search_path = public as $$
declare c text := nullif(trim(p_contato), '');
begin
  if c is not null and (length(c) > 120 or coalesce(p_uf, '') !~ '^[A-Z]{2}$' or coalesce(length(trim(p_municipio)), 0) not between 2 and 80) then
    raise exception 'Escolha o estado e a cidade e escreva um contato curto.'; end if;
  update participantes set convite_contato = c, convite_uf = case when c is null then null else p_uf end,
    convite_municipio = case when c is null then null else trim(p_municipio) end where perfil_id = auth.uid() and programa = 'tester';
  if not found then raise exception 'Somente Testers.'; end if;
end $$;
create or replace function public.meu_convite() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('uf', convite_uf, 'municipio', convite_municipio, 'contato', convite_contato) from participantes where perfil_id = auth.uid() and programa = 'tester'
$$;

-- Retaguarda
create or replace function public.inscricoes_painel() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  return jsonb_build_object('abertas', (select inscricoes from programas where codigo = 'tester'),
    'lista', coalesce((select jsonb_agg(to_jsonb(i) order by i.aceite_em desc) from (select * from inscricoes_tester order by aceite_em desc limit 500) i), '[]'));
end $$;
create or replace function public.receber_inscricoes(p_abertas boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  update programas set inscricoes = p_abertas where codigo = 'tester';
end $$;
create or replace function public.excluir_inscricao(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  delete from inscricoes_tester where id = p_id;
end $$;

-- Exclusão pela própria pessoa (LGPD, art. 18). Vale só para a Conta Pessoal: o que é da rede nunca é apagado.
create or replace function public.motivo_sem_exclusao() returns text language sql stable security definer set search_path = public as $$
  select case when p.papel = 'admin' then 'A conta de administrador não é excluída.'
    when p.foi_da_rede or exists (select 1 from lotacoes where perfil_id = p.id) or exists (select 1 from semed_membros where perfil_id = p.id)
      or exists (select 1 from vinculos v join turmas t on t.id = v.turma_id where v.professor_id = p.id and t.dono_id is null)
    then 'Esta conta já fez parte de uma rede de ensino, e os registros feitos na rede são mantidos. Para encerrar o acesso, escreva para contato@ducai.com.br.'
    else '' end from perfis p where p.id = auth.uid()
$$;
-- O arquivo do ano encerrado não impede a pessoa de apagar as turmas da própria Conta Pessoal
create or replace function public.trava_ano() returns trigger language plpgsql security definer set search_path = public as $$
declare v jsonb; t uuid;
begin
  if tg_op = 'DELETE' then v := to_jsonb(old); else v := to_jsonb(new); end if;
  if current_setting('ducai.excluindo_conta', true) = auth.uid()::text then return coalesce(new, old); end if;
  if v->>tg_argv[0] is null then return coalesce(new, old); end if;
  if tg_nargs > 1 then execute format('select turma_id from %I where id = $1', tg_argv[1]) into t using (v->>tg_argv[0])::uuid;
  else t := (v->>tg_argv[0])::uuid; end if;
  if t is not null and ano_encerrado_turma(t) then raise exception 'Este ano letivo está encerrado: o arquivo é só para consulta.'; end if;
  return coalesce(new, old);
end $$;
create or replace function public.excluir_minha_conta(p_email text) returns void language plpgsql security definer set search_path = public, auth as $$
declare eu uuid := auth.uid(); c perfis; motivo text;
begin
  select * into c from perfis where id = eu;
  if c.id is null then raise exception 'Entre na sua conta.'; end if;
  motivo := motivo_sem_exclusao();
  if motivo <> '' then raise exception '%', motivo; end if;
  if lower(trim(p_email)) is distinct from lower(c.email) then raise exception 'O e-mail digitado não confere.'; end if;
  begin
    perform set_config('ducai.excluindo_conta', eu::text, true);
    delete from provas where criado_por = eu and (turma_id is null or turma_id in (select id from turmas where dono_id = eu));
    delete from turmas where dono_id = eu;
    delete from questoes where autor_id = eu and situacao <> 'aprovada' and not coalesce(compartilhada, false)
      and not exists (select 1 from provas v where questoes.id = any(v.questoes));
    update escolas set criado_por = null where criado_por = eu;
    delete from inscricoes_tester where email = lower(c.email);
    delete from auth.users where id = eu;
    perform set_config('ducai.excluindo_conta', '', true);
  exception when foreign_key_violation or check_violation or not_null_violation then
    raise exception 'Não foi possível excluir: há registros desta conta ligados a outras pessoas. Escreva para contato@ducai.com.br.';
  end;
  insert into admin_acoes (admin_id, alvo_id, acao) values (null, null, 'Uma Conta Pessoal foi excluída pela própria pessoa');
end $$;

revoke execute on function public.vagas_programas(), public.inscrever_tester(text, text, text, text, boolean), public.buscar_convites(text, text),
  public.publicar_convite(text, text, text), public.meu_convite(), public.inscricoes_painel(), public.receber_inscricoes(boolean),
  public.excluir_inscricao(uuid), public.motivo_sem_exclusao(), public.excluir_minha_conta(text) from public, anon, authenticated;
grant execute on function public.vagas_programas(), public.inscrever_tester(text, text, text, text, boolean), public.buscar_convites(text, text) to anon, authenticated;
grant execute on function public.publicar_convite(text, text, text), public.meu_convite(), public.inscricoes_painel(), public.receber_inscricoes(boolean),
  public.excluir_inscricao(uuid), public.motivo_sem_exclusao(), public.excluir_minha_conta(text) to authenticated;
select 'ok' as resultado;
