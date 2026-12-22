-- DUCAI 0097 (pedido do usuário, 22/12/2026): planos da Conta Pessoal (Grátis, Pago e Premium) e limites de uso.
-- TUDO DESLIGADO: enquanto planos_config.ativo = false, ninguém tem limite. Sem cobrança nem serviço de pagamento.
-- Os limites só barram item NOVO. Nada que já existe é apagado ou escondido.
create table if not exists public.planos_config (id boolean primary key default true check (id), ativo boolean not null default false, alterado_em timestamptz, alterado_por uuid references public.perfis(id) on delete set null);
insert into public.planos_config (id) values (true) on conflict do nothing;
-- Nulo = sem limite; 0 = recurso não incluído
create table if not exists public.planos_limites (recurso text primary key, nome text not null, gratis int, pago int, premium int);
insert into public.planos_limites (recurso, nome, gratis, pago, premium) values
  ('escolas', 'Escolas', 2, 5, null), ('turmas', 'Turmas ativas', 6, 15, null), ('provas_turma_trimestre', 'Provas por turma e trimestre', 2, null, null),
  ('resultado_habilidade', 'Resultado das provas por habilidade', 0, null, null), ('copiar_plano', 'Cópia de plano para outra escola', 0, null, null),
  ('boletim_pdf', 'Boletim e relatórios em PDF', 0, null, null), ('conquistas', 'Atividades e conquistas', 0, null, null),
  ('sala_atividades', 'Atividades salvas na DUCAI Sala', 1, 10, null), ('sala_modelos', 'Modelos prontos da DUCAI Sala', 0, 0, null),
  ('mapa_aprendizagem', 'Mapa da aprendizagem', 0, 0, null), ('documentos', 'Pastas e documentos', 0, 0, null), ('cobertura_curricular', 'Cobertura curricular completa', 0, 0, null),
  ('evidencias', 'Registro de evidências', 0, 0, null), ('recomposicao', 'Recomposição da aprendizagem', 0, 0, null), ('coerencia', 'Assistente de coerência', 0, 0, null),
  ('compartilhar', 'Documentos compartilhados', 0, 0, null), ('jornada', 'Minha Jornada Docente', 0, 0, null)
on conflict (recurso) do nothing;
create table if not exists public.assinaturas (perfil_id uuid primary key references public.perfis(id) on delete cascade, plano text not null check (plano in ('pago', 'premium')), ate date, criada_em timestamptz not null default now(), definida_por uuid references public.perfis(id) on delete set null);
alter table public.planos_config enable row level security;
alter table public.planos_limites enable row level security;
alter table public.assinaturas enable row level security;
drop policy if exists planos_config_ler on public.planos_config; drop policy if exists planos_limites_ler on public.planos_limites; drop policy if exists assinaturas_ler on public.assinaturas;
create policy planos_config_ler on public.planos_config for select to authenticated using (public.eh_admin());
create policy planos_limites_ler on public.planos_limites for select to authenticated using (true);
create policy assinaturas_ler on public.assinaturas for select to authenticated using (perfil_id = auth.uid() or public.eh_admin());
revoke all on public.planos_config, public.planos_limites, public.assinaturas from anon, authenticated;
grant select on public.planos_config, public.planos_limites, public.assinaturas to authenticated;

create or replace function public.meu_plano() returns text language sql stable security definer set search_path = public as $$
  select coalesce((select plano from assinaturas where perfil_id = auth.uid() and (ate is null or ate >= (now() at time zone 'America/Sao_Paulo')::date)), 'gratis')
$$;
create or replace function public.limite_plano(p_recurso text) returns int language sql stable security definer set search_path = public as $$
  select case when not coalesce((select ativo from planos_config), false) then null
    else (select case meu_plano() when 'premium' then premium when 'pago' then pago else gratis end from planos_limites where recurso = p_recurso) end
$$;
create or replace function public.barrar_limite(p_recurso text, p_atual bigint) returns void language plpgsql stable security definer set search_path = public as $$
declare lim int := limite_plano(p_recurso);
begin
  if lim is null or p_atual < lim then return; end if;
  if lim = 0 then raise exception 'Este recurso não faz parte do seu plano.'; end if;
  raise exception 'Limite do seu plano: % (%). O que você já criou continua guardado.', lim, (select lower(nome) from planos_limites where recurso = p_recurso);
end $$;
revoke execute on function public.meu_plano(), public.limite_plano(text), public.barrar_limite(text, bigint) from public, anon;
grant execute on function public.meu_plano(), public.limite_plano(text) to authenticated;

-- Só contam a Conta Pessoal: turmas próprias, escolas escolhidas pelo professor e provas dessas turmas
create or replace function public.limite_turmas() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.dono_id is null or new.arquivada or (tg_op = 'UPDATE' and not old.arquivada) then return new; end if;
  perform barrar_limite('turmas', (select count(*) from turmas where dono_id = new.dono_id and not arquivada and id <> new.id));
  return new;
end $$;
create or replace function public.limite_escolas() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from atuacoes where perfil_id = new.perfil_id and escola_id = new.escola_id) then return new; end if;
  perform barrar_limite('escolas', (select count(*) from atuacoes where perfil_id = new.perfil_id)); return new;
end $$;
create or replace function public.limite_provas() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.turma_id is not null and turma_propria(new.turma_id) then
    perform barrar_limite('provas_turma_trimestre', (select count(*) from provas where turma_id = new.turma_id and trimestre is not distinct from new.trimestre)); end if;
  return new;
end $$;
revoke execute on function public.limite_turmas(), public.limite_escolas(), public.limite_provas() from public, anon, authenticated;
drop trigger if exists limite_turmas on public.turmas;
create trigger limite_turmas before insert or update of arquivada on public.turmas for each row execute function public.limite_turmas();
drop trigger if exists limite_escolas on public.atuacoes;
create trigger limite_escolas before insert on public.atuacoes for each row execute function public.limite_escolas();
drop trigger if exists limite_provas on public.provas;
create trigger limite_provas before insert on public.provas for each row execute function public.limite_provas();

-- Administração: ligar ou desligar os limites e definir o plano de uma conta
create or replace function public.ligar_limites(p_ativo boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not eh_admin() then raise exception 'Só a administração.'; end if;
  update planos_config set ativo = p_ativo, alterado_em = now(), alterado_por = auth.uid() where id;
end $$;
create or replace function public.definir_plano(p_email text, p_plano text, p_ate date default null) returns text language plpgsql security definer set search_path = public as $$
declare u perfis;
begin
  if not eh_admin() then raise exception 'Só a administração.'; end if;
  select * into u from perfis where lower(email) = lower(trim(p_email));
  if u.id is null then raise exception 'Nenhuma conta com este e-mail.'; end if;
  if p_plano = 'gratis' then delete from assinaturas where perfil_id = u.id;
  else insert into assinaturas (perfil_id, plano, ate, definida_por) values (u.id, p_plano, p_ate, auth.uid())
    on conflict (perfil_id) do update set plano = excluded.plano, ate = excluded.ate, definida_por = excluded.definida_por; end if;
  return coalesce(u.nome, u.email);
end $$;
revoke execute on function public.ligar_limites(boolean), public.definir_plano(text, text, date) from public, anon;
grant execute on function public.ligar_limites(boolean), public.definir_plano(text, text, date) to authenticated;
select 'ok' as resultado;
