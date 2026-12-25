-- DUCAI 0325 (pedido do usuário, 25/12/2026): retaguarda, etapa 2 (Contas). Lista única, ficha, bloqueio e registro de ações.
-- Só a administração. Só contas e números: nenhum dado de aluno sai daqui. Aditiva.
create table if not exists public.admin_acoes (
  id bigint generated always as identity primary key, admin_id uuid references public.perfis(id) on delete set null,
  alvo_id uuid references public.perfis(id) on delete cascade, acao text not null, em timestamptz not null default now());
alter table public.admin_acoes enable row level security;
revoke all on public.admin_acoes from anon, authenticated;

create or replace function public.anotar_admin(p_alvo uuid, p_acao text) returns void language sql security definer set search_path = public as $$
  insert into admin_acoes (admin_id, alvo_id, acao) values (auth.uid(), p_alvo, p_acao)
$$;
revoke execute on function public.anotar_admin(uuid, text) from public, anon, authenticated;

-- Envios feitos pela tela (o e-mail sai pelo próprio Supabase): só registra
create or replace function public.registrar_envio(p_alvo uuid, p_tipo text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  perform anotar_admin(p_alvo, case p_tipo when 'senha' then 'Enviou e-mail para redefinir a senha' else 'Reenviou o e-mail de confirmação' end);
end $$;

-- Bloquear impede novas entradas e encerra as sessões; nada é apagado
create or replace function public.bloquear_conta(p_alvo uuid, p_bloquear boolean) returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  if p_alvo = auth.uid() or exists (select 1 from perfis where id = p_alvo and papel = 'admin') then raise exception 'A conta de administrador não pode ser bloqueada.'; end if;
  update auth.users set banned_until = case when p_bloquear then 'infinity'::timestamptz end where id = p_alvo;
  if not found then raise exception 'Conta não encontrada.'; end if;
  if p_bloquear then delete from auth.sessions where user_id = p_alvo; end if;
  perform anotar_admin(p_alvo, case when p_bloquear then 'Bloqueou a conta' else 'Desbloqueou a conta' end);
end $$;

create or replace function public.contas_lista() returns table (id uuid, nome text, email text, papel text, pessoal boolean, escola text, plano text, confirmado boolean, bloqueado boolean, ultimo_acesso timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  return query select p.id, p.nome, p.email, p.papel::text, p.escola_id is null or p.modo_trabalho = 'autonomo', e.nome,
      coalesce((select a.plano from assinaturas a where a.perfil_id = p.id and (a.ate is null or a.ate >= current_date)), 'gratis'),
      u.email_confirmed_at is not null, coalesce(u.banned_until > now(), false), u.last_sign_in_at
    from perfis p join auth.users u on u.id = p.id left join escolas e on e.id = coalesce(p.escola_id, p.escola_solicitada)
    order by p.criado_em desc;
end $$;

create or replace function public.conta_ficha(p_alvo uuid) returns jsonb language plpgsql stable security definer set search_path = public, auth as $$
declare r jsonb;
begin
  if not eh_admin() then raise exception 'Somente a administração.'; end if;
  select jsonb_build_object(
    'criado_em', p.criado_em,
    'ate', a.ate,
    'turmas_proprias', (select count(*) from turmas t where t.dono_id = p.id and not t.arquivada),
    'lotacoes', coalesce((select jsonb_agg(e.nome || ' · ' || c.nome) from lotacoes l join escolas e on e.id = l.escola_id join escola_cargos c on c.escola_id = l.escola_id and c.codigo = l.cargo where l.perfil_id = p.id), '[]'),
    'redes', coalesce((select jsonb_agg(n.nome || ' · ' || m.setor) from semed_membros m join redes n on n.id = m.rede_id where m.perfil_id = p.id), '[]'),
    'pagamentos', coalesce((select jsonb_agg(jsonb_build_object('em', c.em, 'plano', g.plano, 'meio', g.meio, 'valor', g.valor, 'ate', c.ate) order by c.em desc) from pagamentos g join pagamentos_confirmados c on c.pedido_id = g.id where g.perfil_id = p.id), '[]'),
    'mensagens', (select count(*) from contatos m where lower(m.email) = lower(p.email)),
    'acoes', coalesce((select jsonb_agg(jsonb_build_object('em', x.em, 'acao', x.acao) order by x.em desc, x.id desc) from (select * from admin_acoes where alvo_id = p.id order by id desc limit 20) x), '[]'))
  into r from perfis p left join assinaturas a on a.perfil_id = p.id where p.id = p_alvo;
  return r;
end $$;
revoke execute on function public.registrar_envio(uuid, text), public.bloquear_conta(uuid, boolean), public.contas_lista(), public.conta_ficha(uuid) from public, anon;
grant execute on function public.registrar_envio(uuid, text), public.bloquear_conta(uuid, boolean), public.contas_lista(), public.conta_ficha(uuid) to authenticated;

-- Todo ajuste de função, escola, turno ou plano feito pela administração fica registrado, venha de qual tela vier
create or replace function public.anotar_mudanca_perfil() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if eh_admin() and new.id <> auth.uid() then
    if new.papel is distinct from old.papel then perform anotar_admin(new.id, 'Mudou a função de ' || old.papel || ' para ' || new.papel); end if;
    if new.escola_id is distinct from old.escola_id then perform anotar_admin(new.id, 'Mudou a escola para ' || coalesce((select nome from escolas where id = new.escola_id), 'sem escola')); end if;
    if new.turnos is distinct from old.turnos then perform anotar_admin(new.id, 'Mudou os turnos para ' || coalesce(nullif(array_to_string(new.turnos, ', '), ''), 'nenhum')); end if;
  end if;
  return null;
end $$;
create or replace function public.anotar_mudanca_plano() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if eh_admin() then
    if tg_op = 'DELETE' then
      -- Exclusão em cascata da própria conta: não há mais o que anotar
      if exists (select 1 from perfis where id = old.perfil_id) then perform anotar_admin(old.perfil_id, 'Voltou a conta para o plano Grátis'); end if;
    else
      perform anotar_admin(new.perfil_id, 'Definiu o plano ' || case new.plano when 'pago' then 'Básico' else 'Premium' end || coalesce(' até ' || to_char(new.ate, 'DD/MM/YYYY'), ''));
    end if;
  end if;
  return null;
end $$;
revoke execute on function public.anotar_mudanca_perfil(), public.anotar_mudanca_plano() from public, anon, authenticated;
drop trigger if exists zz_admin_acoes on public.perfis;
create trigger zz_admin_acoes after update of papel, escola_id, turnos on public.perfis for each row execute function public.anotar_mudanca_perfil();
drop trigger if exists zz_admin_acoes on public.assinaturas;
create trigger zz_admin_acoes after insert or update or delete on public.assinaturas for each row execute function public.anotar_mudanca_plano();
