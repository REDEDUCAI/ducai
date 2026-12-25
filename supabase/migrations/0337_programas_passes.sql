-- DUCAI 0337 (pedido do usuário, 25/12/2026): Básico R$ 19,70 e Premium R$ 29,70; programas CoCriador, Tester e
-- Fundador, com Passes de uso único. Os programas nascem FECHADOS e a venda continua fechada. Aditiva.
update public.planos_config set precos = '{"pago/mes":19.70,"pago/tri":56.15,"pago/ano":212.76,"premium/mes":29.70,"premium/tri":84.65,"premium/ano":320.76}' where true;
alter table public.planos_config alter column precos set default '{"pago/mes":19.70,"pago/tri":56.15,"pago/ano":212.76,"premium/mes":29.70,"premium/tri":84.65,"premium/ano":320.76}';
alter table public.pagamentos add column if not exists desconto_meses int; -- cartão: meses que ainda restam com desconto

create table if not exists public.programas (
  codigo text primary key check (codigo in ('cocriador', 'tester', 'fundador')), nome text not null,
  vagas int not null check (vagas >= 0), aberto boolean not null default false,
  preco_pago numeric(8,2), preco_premium numeric(8,2), meses_pago int, tolerancia int not null default 0,
  meta int not null default 10, passes int not null default 10, prazo int not null default 45);
insert into public.programas (codigo, nome, vagas, preco_pago, preco_premium, meses_pago, tolerancia) values
  ('cocriador', 'CoCriador', 50, null, 14.85, null, 0),
  ('tester', 'Tester', 500, null, 14.85, null, 0),
  ('fundador', 'Fundador', 5000, 9.80, 19.70, 24, 90)
on conflict (codigo) do nothing;
create table if not exists public.passes (
  codigo text primary key default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  programa text not null references public.programas(codigo),
  tester_id uuid references public.perfis(id) on delete cascade, criado_em timestamptz not null default now(),
  revogado_em timestamptz, usado_por uuid references public.perfis(id) on delete set null, usado_em timestamptz);
create table if not exists public.participantes (
  perfil_id uuid primary key references public.perfis(id) on delete cascade, programa text not null references public.programas(codigo),
  entrada timestamptz not null default now(), passe text references public.passes(codigo) on delete set null, meta_em timestamptz);
alter table public.programas enable row level security;
alter table public.passes enable row level security;
alter table public.participantes enable row level security;
revoke all on public.programas, public.passes, public.participantes from anon, authenticated;

-- Dias dados pelo programa. definida_por preenchido: não vira crédito na troca de plano. Nunca rebaixa plano em vigor.
create or replace function public.dar_dias(p_perfil uuid, p_plano text, p_prazo interval) returns void language plpgsql security definer set search_path = public as $$
declare a assinaturas; hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  select * into a from assinaturas where perfil_id = p_perfil for update;
  if a.perfil_id is null then
    insert into assinaturas (perfil_id, plano, ate, definida_por) values (p_perfil, p_plano, (hoje + p_prazo)::date, p_perfil);
  elsif a.ate is null or (a.ate >= hoje and a.plano = 'premium' and p_plano = 'pago') then return;
  elsif a.ate >= hoje and a.plano = p_plano then update assinaturas set ate = (a.ate + p_prazo)::date where perfil_id = p_perfil;
  else update assinaturas set plano = p_plano, ate = (hoje + p_prazo)::date, definida_por = p_perfil where perfil_id = p_perfil;
  end if;
end $$;

-- Meses de Básico já pagos (sem os pagamentos de teste ou estornados)
create or replace function public.meses_pagos(p_perfil uuid) returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(case g.periodo when 'mes' then 1 when 'tri' then 3 else 12 end), 0)::int
  from pagamentos g join pagamentos_confirmados c on c.pedido_id = g.id where g.perfil_id = p_perfil and g.plano = 'pago' and not g.teste
$$;
-- Preço da pessoa: o do programa enquanto a assinatura não for interrompida; senão, o normal
create or replace function public.preco_para(p_perfil uuid, p_plano text, p_periodo text) returns numeric language plpgsql stable security definer set search_path = public as $$
declare r programas; m numeric; a assinaturas; n int := case p_periodo when 'mes' then 1 when 'tri' then 3 else 12 end;
  normal numeric := preco(p_plano || '/' || p_periodo); hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  select p.* into r from participantes x join programas p on p.codigo = x.programa where x.perfil_id = p_perfil;
  m := case p_plano when 'pago' then r.preco_pago when 'premium' then r.preco_premium end;
  if m is null or normal is null then return normal; end if;
  select * into a from assinaturas where perfil_id = p_perfil;
  if a.perfil_id is null or a.ate < hoje - r.tolerancia then return normal; end if;
  if p_plano = 'pago' and r.meses_pago is not null and meses_pagos(p_perfil) + n > r.meses_pago then return normal; end if;
  return least(normal, round(m * n * case p_periodo when 'mes' then 1 when 'tri' then 0.95 else 0.90 end, 2));
end $$;
create or replace function public.meus_precos() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_object_agg(pl || '/' || pe, preco_para(auth.uid(), pl, pe)) from unnest(array['pago','premium']) pl, unnest(array['mes','tri','ano']) pe
$$;

create or replace function public.novo_pedido(p_plano text, p_periodo text, p_meio text) returns public.pagamentos language plpgsql security definer set search_path = public as $$
declare r pagamentos; v numeric; resta int;
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if not vendas_abertas() then raise exception 'Os planos pagos ainda não estão à venda.'; end if;
  v := preco_para(auth.uid(), p_plano, p_periodo);
  if v is null or p_meio not in ('pix', 'cartao') then raise exception 'Plano inválido.'; end if;
  if (select count(*) from pagamentos where perfil_id = auth.uid() and criado_em > now() - interval '1 hour') >= 10 then
    raise exception 'Muitas tentativas. Aguarde um pouco.'; end if;
  if p_plano = 'pago' and v < preco(p_plano || '/' || p_periodo) then
    select p.meses_pago - meses_pagos(auth.uid()) into resta from participantes x join programas p on p.codigo = x.programa where x.perfil_id = auth.uid();
  end if;
  insert into pagamentos (perfil_id, plano, periodo, meio, valor, desconto_meses) values (auth.uid(), p_plano, p_periodo, p_meio, v, resta) returning * into r;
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
        base := hoje + floor((a.ate - hoje) * preco_para(p.perfil_id, a.plano, 'mes') / preco_para(p.perfil_id, p.plano, 'mes'))::int;
      end if;
    end if;
    novo := (base + case p.periodo when 'mes' then interval '1 month' when 'tri' then interval '3 months' else interval '1 year' end)::date;
    insert into assinaturas (perfil_id, plano, ate) values (p.perfil_id, p.plano, novo)
      on conflict (perfil_id) do update set plano = excluded.plano, ate = excluded.ate, definida_por = null;
  end if;
  insert into pagamentos_confirmados (chave, pedido_id, ate) values (p_chave, p.id, novo);
  return novo;
end $$;

-- O que o Passe oferece (para mostrar antes de ativar)
create or replace function public.ver_passe(p_codigo text) returns public.programas language sql stable security definer set search_path = public as $$
  select p.* from passes s join programas p on p.codigo = s.programa where s.codigo = upper(trim(p_codigo)) and s.usado_em is null and s.revogado_em is null and p.aberto
$$;
create or replace function public.ativar_passe(p_codigo text) returns text language plpgsql security definer set search_path = public, auth as $$
declare s passes; r programas; t participantes; eu perfis;
begin
  select * into eu from perfis where id = auth.uid();
  if eu.id is null then raise exception 'Entre na sua conta.'; end if;
  if eu.papel = 'admin' then raise exception 'A conta de administrador não participa dos programas.'; end if;
  if eu.papel = 'pendente' or not exists (select 1 from auth.users where id = eu.id and email_confirmed_at is not null) then
    raise exception 'Complete o seu cadastro (e-mail confirmado e CPF) antes de ativar o Passe.'; end if;
  select * into s from passes where codigo = upper(trim(p_codigo)) for update;
  if s.codigo is null or s.usado_em is not null or s.revogado_em is not null then raise exception 'Passe inválido ou já utilizado.'; end if;
  select * into r from programas where codigo = s.programa for update;
  if not r.aberto then raise exception 'Este programa não está aberto no momento.'; end if;
  if exists (select 1 from participantes where perfil_id = eu.id) then raise exception 'A sua conta já participa de um programa.'; end if;
  if (select count(*) from participantes where programa = r.codigo) >= r.vagas then raise exception 'As vagas deste programa terminaram.'; end if;
  if r.codigo = 'cocriador' and exists (select 1 from escolas e where e.inep = '32073364' and (e.id = eu.escola_id
      or exists (select 1 from lotacoes l where l.perfil_id = eu.id and l.escola_id = e.id))) then
    raise exception 'A escola piloto não participa do programa CoCriador.'; end if;
  insert into participantes (perfil_id, programa, passe) values (eu.id, r.codigo, s.codigo);
  update passes set usado_por = eu.id, usado_em = now() where codigo = s.codigo;
  if r.codigo = 'cocriador' then perform dar_dias(eu.id, 'premium', interval '24 months');
  else perform dar_dias(eu.id, 'pago', interval '30 days'); end if;
  if r.codigo = 'tester' then
    insert into passes (programa, tester_id) select 'fundador', eu.id from generate_series(1, r.passes);
  end if;
  -- Missão do Tester: pessoas diferentes que ativaram os Passes dele dentro do prazo
  if s.tester_id is not null then
    select * into t from participantes where perfil_id = s.tester_id and programa = 'tester' for update;
    select * into r from programas where codigo = 'tester';
    if t.perfil_id is not null and t.meta_em is null and now() <= t.entrada + r.prazo * interval '1 day'
       and (select count(*) from passes where tester_id = t.perfil_id and usado_em is not null) >= r.meta then
      perform dar_dias(t.perfil_id, 'pago', interval '12 months');
      update participantes set meta_em = now() where perfil_id = t.perfil_id;
    end if;
  end if;
  return s.programa;
end $$;
create or replace function public.meu_programa() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('programa', x.programa, 'nome', p.nome, 'entrada', x.entrada, 'meta', p.meta, 'prazo_ate', x.entrada + p.prazo * interval '1 day', 'meta_em', x.meta_em,
    'ativados', (select count(*) from passes where tester_id = x.perfil_id and usado_em is not null),
    'passes', coalesce((select jsonb_agg(jsonb_build_object('codigo', s.codigo, 'usado', s.usado_em is not null) order by s.usado_em nulls first, s.criado_em, s.codigo)
      from passes s where s.tester_id = x.perfil_id and s.revogado_em is null), '[]'))
  from participantes x join programas p on p.codigo = x.programa where x.perfil_id = auth.uid()
$$;
-- O Tester troca um Passe ainda não usado; a administração revoga qualquer Passe não usado
create or replace function public.revogar_passe(p_codigo text) returns void language plpgsql security definer set search_path = public as $$
declare s passes;
begin
  select * into s from passes where codigo = p_codigo for update;
  if s.codigo is null or not (eh_admin() or coalesce(s.tester_id = auth.uid(), false)) then raise exception 'Passe não encontrado.'; end if;
  if s.usado_em is not null or s.revogado_em is not null then raise exception 'Este Passe já foi usado ou revogado.'; end if;
  update passes set revogado_em = now() where codigo = s.codigo;
  if s.tester_id = auth.uid() then
    if (select count(*) from passes where tester_id = s.tester_id) >= 100 then raise exception 'Limite de trocas de Passes atingido.'; end if;
    insert into passes (programa, tester_id) values (s.programa, s.tester_id);
  end if;
end $$;

-- Retaguarda
create or replace function public.programas_painel() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  return jsonb_build_object(
    'programas', (select jsonb_agg(to_jsonb(p) || jsonb_build_object('ocupadas', (select count(*) from participantes x where x.programa = p.codigo)) order by p.vagas) from programas p),
    'passes', coalesce((select jsonb_agg(to_jsonb(y)) from (select s.codigo, s.programa, t.nome tester, u.email usado_por, s.usado_em, s.revogado_em
      from passes s left join perfis t on t.id = s.tester_id left join perfis u on u.id = s.usado_por order by s.criado_em desc, s.codigo limit 500) y), '[]'));
end $$;
create or replace function public.salvar_programa(p_codigo text, p_aberto boolean, p_vagas int, p_meta int, p_passes int, p_prazo int) returns void language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  if p_vagas not between 0 and 100000 or p_meta not between 1 and 100 or p_passes not between 1 and 50 or p_prazo not between 1 and 365 then raise exception 'Valor inválido.'; end if;
  update programas set aberto = p_aberto, vagas = p_vagas, meta = p_meta, passes = p_passes, prazo = p_prazo where codigo = p_codigo;
end $$;
create or replace function public.gerar_passes(p_programa text, p_quantos int) returns void language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  if p_quantos not between 1 and 100 then raise exception 'Gere de 1 a 100 Passes por vez.'; end if;
  insert into passes (programa) select p_programa from generate_series(1, p_quantos);
end $$;

revoke execute on function public.dar_dias(uuid, text, interval), public.meses_pagos(uuid), public.preco_para(uuid, text, text), public.meus_precos(),
  public.novo_pedido(text, text, text), public.liberar_plano(uuid, text), public.ver_passe(text), public.ativar_passe(text), public.meu_programa(),
  public.revogar_passe(text), public.programas_painel(), public.salvar_programa(text, boolean, int, int, int, int), public.gerar_passes(text, int) from public, anon, authenticated;
grant execute on function public.meus_precos(), public.novo_pedido(text, text, text), public.ver_passe(text), public.ativar_passe(text), public.meu_programa(),
  public.revogar_passe(text), public.programas_painel(), public.salvar_programa(text, boolean, int, int, int, int), public.gerar_passes(text, int) to authenticated;
grant execute on function public.liberar_plano(uuid, text) to service_role;
select 'ok' as resultado;
