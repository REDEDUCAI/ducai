-- DUCAI 0330: melhorias da retaguarda (relatório de 25/12/2026, pedido do usuário: "implante o que trouxe no relatório").

-- 1) O administrador entra em qualquer escola institucional, com as funções de Gestão (mesmo mecanismo da equipe da rede)
create or replace function public.nivel_rede(p_escola uuid) returns text language sql stable security definer set search_path = public as $$
  select case when p.papel = 'admin' then 'gestao' else m.nivel end
    from perfis p join escolas e on e.id = p.rede_escola_id and e.modo = 'institucional' and not e.demo
    left join semed_membros m on m.rede_id = e.rede_id and m.perfil_id = p.id
   where p.id = auth.uid() and p.rede_escola_id = p_escola and p.papel <> 'pendente' and p.modo_trabalho is distinct from 'autonomo'
     and (p.papel = 'admin' or m.nivel is not null)
$$;
create or replace function public.entrar_escola_rede(p_escola uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() and not exists (select 1 from semed_membros where perfil_id = auth.uid()) then raise exception 'Só a equipe da rede entra nas escolas da rede.'; end if;
  if p_escola is not null and not exists (select 1 from escolas e where e.id = p_escola and e.modo = 'institucional' and not e.demo
      and (eh_admin() or exists (select 1 from semed_membros m where m.rede_id = e.rede_id and m.perfil_id = auth.uid()))) then
    raise exception 'Esta escola não está ativa na sua rede.'; end if;
  update perfis set modo_trabalho = 'rede', rede_escola_id = p_escola where id = auth.uid();
end $$;

-- 2) Regras editáveis por rede. Vazio = padrão (média 60, frequência 75%, Busca Ativa 7,5%, paralela 15 dias, Nota 10 atual)
alter table public.redes add column if not exists regras jsonb not null default '{}';
create or replace function public.definir_regras_rede(p_rede uuid, p_regras jsonb) returns void language plpgsql security definer set search_path = public as $$
declare k text; v jsonb;
begin
  if not (eh_admin() or eh_semed(p_rede, array['gestao'])) then raise exception 'Só a gestão da rede altera as regras.'; end if;
  if coalesce((p_regras->>'media')::numeric, 60) not between 1 and 100 or coalesce((p_regras->>'freq')::numeric, 75) not between 1 and 100
     or coalesce((p_regras->>'busca')::numeric, 7.5) not between 0.5 and 100 or coalesce((p_regras->>'paralela')::int, 15) not between 1 and 120 then
    raise exception 'Valor fora do limite permitido.'; end if;
  for k, v in select * from jsonb_each(coalesce(p_regras->'conduta', '{}')) loop
    if conduta_pontos(k) is null or abs((v#>>'{}')::int) not between 1 and 5 or sign((v#>>'{}')::int) <> sign(conduta_pontos(k)) then
      raise exception 'Pontos da conduta: de 1 a 5, com o mesmo sinal do padrão.'; end if;
  end loop;
  update redes set regras = p_regras where id = p_rede;
end $$;

create or replace function public.conduta_define_pontos() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.tipo in ('positivo', 'negativo') then
    if public.conduta_pontos(new.conduta) is null then raise exception 'Escolha uma conduta da lista.'; end if;
    new.pontos := coalesce((select (r.regras->'conduta'->>new.conduta)::int from redes r where r.id = rede_da_turma(new.turma_id)), public.conduta_pontos(new.conduta));
    new.tipo := case when new.pontos > 0 then 'positivo' else 'negativo' end;
  elsif new.tipo = 'ocorrencia' then
    new.pontos := case new.gravidade when 'leve' then -5 when 'grave' then -8 when 'gravissima' then -10 end;
    if new.conduta is not null then raise exception 'Conduta só vale para registros positivos ou negativos.'; end if;
  elsif new.conduta is not null then
    raise exception 'Conduta só vale para registros positivos ou negativos.';
  end if;
  return new;
end $$;

-- Valor da regra na rede da turma (ou o padrão)
create or replace function public.regra(p_turma uuid, p_chave text, p_padrao numeric) returns numeric language sql stable security definer set search_path = public as $$
  select coalesce((select (r.regras->>p_chave)::numeric from redes r where r.id = rede_da_turma(p_turma)), p_padrao)
$$;

create or replace function public.busca_ativa_alertas() returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from public.busca_ativa_frequencia() f
   where f.caso_id is null and f.pct_faltas > regra(f.turma_id, 'busca', 7.5)
$$;

CREATE OR REPLACE FUNCTION public.alertas_diario()
 RETURNS TABLE(turma_id uuid, turma text, componente_id uuid, componente text, freq_baixa integer, nota_baixa integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
     where t.n = t.total_av and greatest(t.soma, coalesce(r.nota, 0)) < pontos_trimestre(t.trimestre) * regra(t.turma_id, 'media', 60) / 100
  )
  select p.turma_id, tu.nome, p.componente_id, c.nome,
         (select count(*) from freq f where f.turma_id = p.turma_id and f.componente_id = p.componente_id and f.aulas > 0 and (f.aulas - f.faltas)::numeric / f.aulas < regra(f.turma_id, 'freq', 75) / 100)::int,
         (select count(distinct b.aluno_id) from baixa b where b.turma_id = p.turma_id and b.componente_id = p.componente_id)::int
    from pares p join turmas tu on tu.id = p.turma_id and tu.dono_id is null join componentes c on c.id = p.componente_id
$function$;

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
     and d.dia is not null and current_date - d.dia > regra(av.turma_id, 'paralela', 15)
     and not exists (select 1 from notas_paralela p where p.avaliacao_id = av.id)
     and not exists (select 1 from planos_semanais ps, jsonb_array_elements(coalesce(ps.aulas, '[]'::jsonb)) a
                      where ps.turma_id = av.turma_id and ps.componente_id = av.componente_id
                        and a->>'marca' = 'recuperacao_paralela' and lower(trim(a->>'marca_nome')) = lower(trim(av.nome)))
   order by d.dia
$$;

-- 3) Preços editáveis pela administração (o preço continua decidido no banco) e pagamentos de teste ou estornados
alter table public.planos_config add column if not exists precos jsonb not null
  default '{"pago/mes":9.70,"pago/tri":27.65,"pago/ano":104.76,"premium/mes":19.70,"premium/tri":56.15,"premium/ano":212.76}';
create or replace function public.precos_publicos() returns jsonb language sql stable security definer set search_path = public as $$
  select precos from planos_config
$$;
create or replace function public.preco(p_chave text) returns numeric language sql stable security definer set search_path = public as $$
  select (precos->>p_chave)::numeric from planos_config
$$;
create or replace function public.salvar_precos(p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  foreach k in array array['pago/mes','pago/tri','pago/ano','premium/mes','premium/tri','premium/ano'] loop
    if coalesce((p->>k)::numeric, 0) not between 1 and 5000 then raise exception 'Informe os seis preços, entre R$ 1,00 e R$ 5.000,00.'; end if;
  end loop;
  update planos_config set precos = p where true;
end $$;

alter table public.pagamentos add column if not exists teste boolean not null default false;
create or replace function public.marcar_pagamento(p_pedido uuid, p_teste boolean) returns void language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  update pagamentos set teste = p_teste where id = p_pedido returning perfil_id into v;
  if v is null then raise exception 'Pagamento não encontrado.'; end if;
  perform anotar_admin(v, case when p_teste then 'Marcou pagamento como teste ou estornado' else 'Voltou a contar o pagamento na receita' end);
end $$;

create or replace function public.novo_pedido(p_plano text, p_periodo text, p_meio text) returns public.pagamentos language plpgsql security definer set search_path = public as $$
declare r pagamentos; v numeric;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if not vendas_abertas() then raise exception 'Os planos pagos ainda não estão à venda.'; end if;
  v := preco(p_plano || '/' || p_periodo);
  if v is null or p_meio not in ('pix', 'cartao') then raise exception 'Plano inválido.'; end if;
  if (select count(*) from pagamentos where perfil_id = auth.uid() and criado_em > now() - interval '1 hour') >= 10 then
    raise exception 'Muitas tentativas. Aguarde um pouco.'; end if;
  insert into pagamentos (perfil_id, plano, periodo, meio, valor) values (auth.uid(), p_plano, p_periodo, p_meio, v) returning * into r;
  return r;
end $$;
create or replace function public.liberar_plano(p_pedido uuid, p_chave text) returns date language plpgsql security definer set search_path = public as $$
declare p pagamentos; a assinaturas; hoje date := (now() at time zone 'America/Sao_Paulo')::date; base date; novo date;
begin
  select * into p from pagamentos where id = p_pedido for update;
  if p.id is null then raise exception 'Pedido não encontrado.'; end if;
  if exists (select 1 from pagamentos_confirmados where chave = p_chave) then return (select ate from pagamentos_confirmados where chave = p_chave); end if;
  select * into a from assinaturas where perfil_id = p.perfil_id for update;
  -- Plano sem prazo (dado pela administração) não é alterado.
  if a.perfil_id is not null and a.ate is null then novo := null;
  else
    base := hoje;
    if a.ate >= hoje then
      if a.plano = p.plano then base := a.ate;
      elsif a.definida_por is null then -- só o que foi pago vira crédito
        base := hoje + floor((a.ate - hoje) * preco(a.plano || '/mes') / preco(p.plano || '/mes'))::int;
      end if;
    end if;
    novo := (base + case p.periodo when 'mes' then interval '1 month' when 'tri' then interval '3 months' else interval '1 year' end)::date;
    insert into assinaturas (perfil_id, plano, ate) values (p.perfil_id, p.plano, novo)
      on conflict (perfil_id) do update set plano = excluded.plano, ate = excluded.ate, definida_por = null;
  end if;
  insert into pagamentos_confirmados (chave, pedido_id, ate) values (p_chave, p.id, novo);
  return novo;
end $$;
create or replace function public.assinaturas_painel() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  return jsonb_build_object(
    'contas', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nome', p.nome, 'email', p.email, 'plano', a.plano, 'ate', a.ate,
        'meio', (select g.meio from pagamentos g join pagamentos_confirmados c on c.pedido_id = g.id where g.perfil_id = p.id order by c.em desc limit 1)) order by a.ate nulls last, p.nome)
      from assinaturas a join perfis p on p.id = a.perfil_id), '[]'),
    'pagamentos', coalesce((select jsonb_agg(to_jsonb(x) order by x.em desc) from (
        select c.em, p.id, p.nome, p.email, g.plano, g.meio, g.valor, c.ate, g.id pedido, g.teste from pagamentos_confirmados c join pagamentos g on g.id = c.pedido_id join perfis p on p.id = g.perfil_id order by c.em desc limit 50) x), '[]'),
    'recebido_mes', coalesce((select sum(g.valor) from pagamentos_confirmados c join pagamentos g on g.id = c.pedido_id
        where not g.teste and date_trunc('month', c.em at time zone 'America/Sao_Paulo') = date_trunc('month', now() at time zone 'America/Sao_Paulo')), 0),
    'redes', coalesce((select jsonb_agg(jsonb_build_object('nome', r.nome,
        'escolas', (select count(*) from escolas e where e.rede_id = r.id and e.modo = 'institucional'),
        'contas', (select count(*) from perfis p join escolas e on e.id = p.escola_id where e.rede_id = r.id and p.papel <> 'pendente')) order by r.nome) from redes r), '[]'));
end $$;

-- 4) Aviso geral para os usuários (todos ou uma rede), com data para sair do ar
create table if not exists public.avisos_gerais (
  id uuid primary key default gen_random_uuid(), texto text not null check (length(trim(texto)) between 3 and 500),
  rede_id uuid references public.redes(id) on delete cascade, ate date not null, criado_em timestamptz not null default now());
alter table public.avisos_gerais enable row level security;
drop policy if exists avisos_gerais_ler on public.avisos_gerais;
create policy avisos_gerais_ler on public.avisos_gerais for select to authenticated using (eh_admin() or (
  ate >= (now() at time zone 'America/Sao_Paulo')::date and (rede_id is null
    or exists (select 1 from perfis p join escolas e on e.id in (p.escola_id, p.rede_escola_id, p.escola_ativa_id) where p.id = auth.uid() and e.rede_id = avisos_gerais.rede_id)
    or exists (select 1 from semed_membros s where s.perfil_id = auth.uid() and s.rede_id = avisos_gerais.rede_id))));
drop policy if exists avisos_gerais_admin on public.avisos_gerais;
create policy avisos_gerais_admin on public.avisos_gerais for all to authenticated using (eh_admin()) with check (eh_admin());
grant select, insert, delete on public.avisos_gerais to authenticated;

-- 5) Excluir rede vazia (sem escola, sem equipe)
create or replace function public.excluir_rede(p_rede uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  if exists (select 1 from escolas where rede_id = p_rede) or exists (select 1 from semed_membros where rede_id = p_rede) then
    raise exception 'Só é possível excluir rede sem escolas e sem equipe.'; end if;
  delete from redes where id = p_rede;
end $$;

-- 6) Excluir conta a pedido da pessoa (LGPD). Conta com registros em escola da rede não é excluída: usa-se o bloqueio.
create or replace function public.excluir_conta(p_alvo uuid, p_email text) returns void language plpgsql security definer set search_path = public, auth as $$
declare c perfis;
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  select * into c from perfis where id = p_alvo;
  if c.id is null then raise exception 'Conta não encontrada.'; end if;
  if c.papel = 'admin' then raise exception 'Conta de administrador não é excluída.'; end if;
  if lower(trim(p_email)) is distinct from lower(c.email) then raise exception 'O e-mail digitado não confere.'; end if;
  if exists (select 1 from lotacoes where perfil_id = p_alvo) or exists (select 1 from semed_membros where perfil_id = p_alvo)
     or exists (select 1 from vinculos v join turmas t on t.id = v.turma_id where v.professor_id = p_alvo and t.dono_id is null) then
    raise exception 'Esta conta tem vínculo com escola ou rede. Bloqueie em vez de excluir.'; end if;
  begin
    delete from auth.users where id = p_alvo;
  exception when foreign_key_violation or check_violation or not_null_violation then
    raise exception 'Esta conta tem registros na plataforma. Bloqueie em vez de excluir.';
  end;
  insert into admin_acoes (admin_id, alvo_id, acao) values (auth.uid(), null, 'Excluiu a conta ' || c.email);
end $$;

-- 7) Registro geral das ações da administração
create or replace function public.acoes_admin() returns table (em timestamptz, quem text, alvo text, acao text) language plpgsql stable security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  return query select a.em, q.nome, p.email, a.acao from admin_acoes a left join perfis q on q.id = a.admin_id left join perfis p on p.id = a.alvo_id order by a.em desc limit 100;
end $$;

-- 8) Situação do backup: o GitHub Actions grava aqui depois de testar a restauração
create table if not exists public.backup_registro (em timestamptz not null default now());
alter table public.backup_registro enable row level security;
drop policy if exists backup_admin on public.backup_registro;
create policy backup_admin on public.backup_registro for select to authenticated using (eh_admin());
grant select on public.backup_registro to authenticated;

-- 9) Termos de Uso editáveis (sem registro salvo, vale o texto que está no site)
create table if not exists public.textos (chave text primary key check (chave = 'termos'), conteudo text not null, atualizado_em timestamptz not null default now());
alter table public.textos enable row level security;
drop policy if exists textos_ler on public.textos;
create policy textos_ler on public.textos for select to anon, authenticated using (true);
drop policy if exists textos_admin on public.textos;
create policy textos_admin on public.textos for all to authenticated using (eh_admin()) with check (eh_admin());
grant select on public.textos to anon;
grant select, insert, update, delete on public.textos to authenticated;

revoke execute on function public.definir_regras_rede(uuid, jsonb), public.preco(text), public.salvar_precos(jsonb), public.marcar_pagamento(uuid, boolean),
  public.excluir_rede(uuid), public.excluir_conta(uuid, text), public.acoes_admin() from public, anon;
grant execute on function public.definir_regras_rede(uuid, jsonb), public.salvar_precos(jsonb), public.marcar_pagamento(uuid, boolean),
  public.excluir_rede(uuid), public.excluir_conta(uuid, text), public.acoes_admin() to authenticated;
grant execute on function public.precos_publicos() to anon, authenticated;
