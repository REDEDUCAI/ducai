-- Estrutura administrativa padrão da escola (decisão do usuário, 16/12/2026)
-- Base: Regimento Comum das Escolas da Rede Municipal de Guarapari (SEMED, 2010). Modelo estadual: aguardando documento da SEDU.
create table if not exists public.cargos_modelo (
  tipo_rede text not null, codigo text not null, nome text not null, setor text not null,
  nivel text not null check (nivel in ('gestao', 'pedagogico', 'coordenacao', 'docente', 'secretaria', 'apoio', 'auxiliar')),
  aprova_planos boolean not null default false, ordem int not null, base_legal text,
  primary key (tipo_rede, codigo));
insert into public.cargos_modelo (tipo_rede, codigo, nome, setor, nivel, aprova_planos, ordem, base_legal) values
 ('municipal', 'diretor', 'Diretor(a)', 'Direção', 'gestao', false, 1, 'Regimento Comum, art. 28'),
 ('municipal', 'diretor_adjunto', 'Diretor(a) adjunto(a)', 'Direção', 'gestao', false, 2, 'Regimento Comum, art. 30'),
 ('municipal', 'pedagogo_supervisor', 'Pedagogo(a) supervisor(a)', 'Equipe pedagógica', 'pedagogico', true, 3, 'Regimento Comum, art. 48'),
 ('municipal', 'pedagogo_orientador', 'Pedagogo(a) orientador(a)', 'Equipe pedagógica', 'pedagogico', false, 4, 'Regimento Comum, art. 49'),
 ('municipal', 'coordenador_turno', 'Coordenador(a) de turno', 'Coordenação de turno', 'coordenacao', false, 5, 'Regimento Comum, arts. 50 a 53'),
 ('municipal', 'professor', 'Professor(a)', 'Docência', 'docente', false, 6, 'Regimento Comum, arts. 54 a 56'),
 ('municipal', 'professor_sala_recursos', 'Professor(a) da sala de recursos', 'Docência', 'docente', false, 7, 'Regimento Comum, arts. 43 e 83'),
 ('municipal', 'secretario', 'Secretário(a) escolar', 'Secretaria', 'secretaria', false, 8, 'Regimento Comum, arts. 57 a 81'),
 ('municipal', 'auxiliar_secretaria', 'Auxiliar de secretaria', 'Secretaria', 'secretaria', false, 9, 'Regimento Comum, arts. 57 a 81'),
 ('municipal', 'biblioteca', 'Responsável pela biblioteca', 'Apoio pedagógico', 'apoio', false, 10, 'Regimento Comum, arts. 82 e 83'),
 ('municipal', 'laboratorio_informatica', 'Responsável pelo laboratório de informática', 'Apoio pedagógico', 'apoio', false, 11, 'Regimento Comum, arts. 82 e 83'),
 ('municipal', 'sala_artes', 'Responsável pela sala de artes', 'Apoio pedagógico', 'apoio', false, 12, 'Regimento Comum, arts. 82 e 83'),
 ('municipal', 'merendeira', 'Merendeira', 'Serviços auxiliares', 'auxiliar', false, 13, 'Regimento Comum, arts. 84 a 91'),
 ('municipal', 'servente', 'Servente', 'Serviços auxiliares', 'auxiliar', false, 14, 'Regimento Comum, arts. 84 a 91'),
 ('municipal', 'vigia', 'Vigia', 'Serviços auxiliares', 'auxiliar', false, 15, 'Regimento Comum, arts. 84 a 91')
on conflict do nothing;

create table if not exists public.escola_cargos (
  escola_id uuid not null references public.escolas(id) on delete cascade, codigo text not null,
  nome text not null, setor text not null, nivel text not null, aprova_planos boolean not null default false,
  ordem int not null, base_legal text, ativo boolean not null default true,
  primary key (escola_id, codigo));
create table if not exists public.lotacoes (
  perfil_id uuid not null references public.perfis(id) on delete cascade,
  escola_id uuid not null, cargo text not null, turnos text[] not null default '{}',
  criado_em timestamptz not null default now(), criado_por uuid references public.perfis(id),
  primary key (perfil_id, escola_id, cargo),
  foreign key (escola_id, cargo) references public.escola_cargos(escola_id, codigo) on delete cascade);

-- A escola puxa a estrutura do modelo da sua rede
create or replace function public.puxar_estrutura(p_escola uuid) returns void language sql security definer set search_path = public as $$
  insert into escola_cargos (escola_id, codigo, nome, setor, nivel, aprova_planos, ordem, base_legal)
  select e.id, m.codigo, m.nome, m.setor, m.nivel, m.aprova_planos, m.ordem, m.base_legal
  from escolas e join redes r on r.id = e.rede_id
  join cargos_modelo m on m.tipo_rede = case when r.tipo in ('municipal', 'outra') then 'municipal' else r.tipo end
  where e.id = p_escola on conflict do nothing
$$;
create or replace function public.escola_nova_estrutura() returns trigger language plpgsql security definer set search_path = public as $$
begin perform puxar_estrutura(new.id); return new; end $$;
drop trigger if exists escola_nova_estrutura on public.escolas;
create trigger escola_nova_estrutura after insert or update of rede_id on public.escolas for each row execute function public.escola_nova_estrutura();
select public.puxar_estrutura(id) from public.escolas;

-- Níveis de acesso
create or replace function public.tem_nivel(p_escola uuid, p_niveis text[]) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from lotacoes l join escola_cargos c on c.escola_id = l.escola_id and c.codigo = l.cargo
                 where l.perfil_id = auth.uid() and l.escola_id = p_escola and c.ativo and c.nivel = any(p_niveis))
$$;
create or replace function public.eh_pedagogo_da(escola uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.meu_papel() = 'pedagogo' and public.minha_escola() = escola, false) or public.tem_nivel(escola, array['gestao', 'pedagogico'])
$$;
create or replace function public.gere_estrutura(p_escola uuid) returns boolean language sql stable security definer set search_path = public as $$
  select public.eh_admin() or public.tem_nivel(p_escola, array['gestao'])
$$;
grant execute on function public.tem_nivel(uuid, text[]), public.gere_estrutura(uuid) to authenticated;

alter table public.cargos_modelo enable row level security;
alter table public.escola_cargos enable row level security;
alter table public.lotacoes enable row level security;
drop policy if exists cargos_modelo_ler on public.cargos_modelo; create policy cargos_modelo_ler on public.cargos_modelo for select to authenticated using (true);
drop policy if exists escola_cargos_ler on public.escola_cargos; create policy escola_cargos_ler on public.escola_cargos for select to authenticated using (true);
drop policy if exists lotacoes_ler on public.lotacoes; create policy lotacoes_ler on public.lotacoes for select to authenticated using (perfil_id = auth.uid() or public.eh_admin() or public.eh_pedagogo_da(escola_id));
grant select on public.cargos_modelo, public.escola_cargos, public.lotacoes to authenticated;

-- Ativar ou desativar um cargo na escola (admin ou direção)
create or replace function public.ativar_cargo(p_escola uuid, p_codigo text, p_ativo boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not gere_estrutura(p_escola) then raise exception 'Só a direção da escola ou o administrador altera a estrutura.'; end if;
  update escola_cargos set ativo = p_ativo where escola_id = p_escola and codigo = p_codigo;
end $$;

-- Pessoas da escola (cadastradas nela, aguardando ou lotadas)
create or replace function public.pessoas_da_escola(p_escola uuid)
returns table (id uuid, nome text, email text, papel text, cpf_ok boolean, confirmado boolean, solicitou text, cargos text[]) language plpgsql security definer set search_path = public as $$
begin
  if not (gere_estrutura(p_escola) or eh_pedagogo_da(p_escola)) then raise exception 'Sem acesso.'; end if;
  return query select p.id, p.nome, p.email, p.papel::text, p.cpf_hash is not null, u.email_confirmed_at is not null, p.funcao_solicitada::text,
    coalesce((select array_agg(l.cargo) from lotacoes l where l.perfil_id = p.id and l.escola_id = p_escola), '{}')
  from perfis p join auth.users u on u.id = p.id
  where p.escola_id = p_escola or p.escola_solicitada = p_escola or exists (select 1 from lotacoes l where l.perfil_id = p.id and l.escola_id = p_escola)
  order by p.nome;
end $$;

-- Lotar (e, se estiver aguardando, autorizar) uma pessoa num cargo
create or replace function public.lotar(p_usuario uuid, p_escola uuid, p_cargo text, p_turnos text[] default '{}') returns text language plpgsql security definer set search_path = public as $$
declare c escola_cargos; p perfis;
begin
  if not gere_estrutura(p_escola) then raise exception 'Só a direção da escola ou o administrador lota a equipe.'; end if;
  select * into c from escola_cargos where escola_id = p_escola and codigo = p_cargo and ativo;
  if c.codigo is null then raise exception 'Cargo inexistente ou desativado nesta escola.'; end if;
  if c.nivel = 'gestao' and not eh_admin() then raise exception 'Só o administrador lota a direção.'; end if;
  select * into p from perfis where id = p_usuario;
  if p.papel = 'pendente' then
    if p.cpf_hash is null then return 'sem_cpf'; end if;
    if (select email_confirmed_at from auth.users where id = p_usuario) is null then return 'email_nao_confirmado'; end if;
    update perfis set papel = case when c.nivel in ('gestao', 'pedagogico') then 'pedagogo' else 'professor' end::papel, escola_id = p_escola where id = p_usuario;
  elsif p.escola_id is null then
    update perfis set escola_id = p_escola where id = p_usuario;
  end if;
  if c.aprova_planos then update perfis set papel = 'pedagogo' where id = p_usuario and papel = 'professor'; end if;
  insert into lotacoes (perfil_id, escola_id, cargo, turnos, criado_por) values (p_usuario, p_escola, p_cargo, coalesce(p_turnos, '{}'), auth.uid()) on conflict do nothing;
  return 'ok';
end $$;
create or replace function public.remover_lotacao(p_usuario uuid, p_escola uuid, p_cargo text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not gere_estrutura(p_escola) then raise exception 'Sem acesso.'; end if;
  if p_cargo in (select codigo from escola_cargos where escola_id = p_escola and nivel = 'gestao') and not eh_admin() then raise exception 'Só o administrador altera a direção.'; end if;
  delete from lotacoes where perfil_id = p_usuario and escola_id = p_escola and cargo = p_cargo;
end $$;
grant execute on function public.ativar_cargo(uuid, text, boolean), public.pessoas_da_escola(uuid), public.lotar(uuid, uuid, text, text[]), public.remover_lotacao(uuid, uuid, text) to authenticated;

select (select count(*) from escola_cargos) cargos_nas_escolas, (select count(distinct escola_id) from escola_cargos) escolas_com_estrutura, (select count(*) from escolas) escolas;
