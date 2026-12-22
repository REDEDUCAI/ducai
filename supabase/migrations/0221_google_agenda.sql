-- DUCAI 0221 (pedido do usuário, 22/12/2026): Planner no Google Agenda por endereço secreto de calendário (iCal).
-- Só sai da DUCAI o título, o horário e a escola do compromisso. Descrição, notas, prioridade e situação nunca saem.
-- Nenhuma senha ou autorização do Google é guardada, e o Google não altera nada na DUCAI.
create table if not exists public.agenda_links (
  perfil_id uuid primary key references public.perfis(id) on delete cascade,
  codigo text not null unique, criado_em timestamptz not null default now(), lido_em timestamptz);
alter table public.agenda_links enable row level security;
drop policy if exists agenda_links_ler on public.agenda_links;
create policy agenda_links_ler on public.agenda_links for select to authenticated using (perfil_id = auth.uid());
revoke all on public.agenda_links from anon, authenticated;
grant select on public.agenda_links to authenticated;

insert into public.planos_limites (recurso, nome, gratis, pago, premium) values ('google_agenda', 'Planner no Google Agenda', 0, null, null) on conflict (recurso) do nothing;

-- Cria o endereço ou troca por um novo (o anterior para de funcionar na hora)
create or replace function public.ligar_agenda() returns text language plpgsql volatile security definer set search_path = public as $$
declare c text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if auth.uid() is null then raise exception 'Entre na sua conta.'; end if;
  if (select modo_trabalho from perfis where id = auth.uid()) = 'autonomo' then perform barrar_limite('google_agenda', 0); end if;
  insert into agenda_links (perfil_id, codigo) values (auth.uid(), c)
    on conflict (perfil_id) do update set codigo = excluded.codigo, criado_em = now(), lido_em = null;
  return c;
end $$;
create or replace function public.desligar_agenda() returns void language sql volatile security definer set search_path = public as $$
  delete from agenda_links where perfil_id = auth.uid()
$$;

-- Leitura pelo endereço secreto (página pública /agenda/<codigo>.ics). Nulo = endereço inexistente ou fora do plano.
create or replace function public.agenda_publica(p_codigo text) returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p uuid; plano text;
begin
  update agenda_links set lido_em = now() where codigo = p_codigo returning perfil_id into p;
  if p is null then return null; end if;
  if (select ativo from planos_config) and (select modo_trabalho from perfis where id = p) = 'autonomo' then
    select a.plano into plano from assinaturas a where a.perfil_id = p and (a.ate is null or a.ate >= (now() at time zone 'America/Sao_Paulo')::date);
    if (select case plano when 'premium' then premium when 'pago' then pago else gratis end from planos_limites where recurso = 'google_agenda') = 0 then return null; end if;
  end if;
  return (select coalesce(jsonb_agg(x order by x.inicio), '[]') from (
    select c.id, c.titulo, c.inicio, c.fim, c.dia_inteiro, c.atualizado_em, e.nome as escola
      from compromissos c left join escolas e on e.id = c.escola_id
     where c.perfil_id = p and c.situacao <> 'cancelado' and not coalesce(e.demo, false) and c.inicio > now() - interval '60 days'
     order by c.inicio limit 1000) x);
end $$;
revoke execute on function public.ligar_agenda(), public.desligar_agenda(), public.agenda_publica(text) from public, anon;
grant execute on function public.ligar_agenda(), public.desligar_agenda() to authenticated;
grant execute on function public.agenda_publica(text) to anon, authenticated;
select 'ok' as resultado;
