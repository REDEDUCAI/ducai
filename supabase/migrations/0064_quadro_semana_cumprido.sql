-- Plano semanal em quadro (pedido do usuário, 19/12/2026): por habilidade, código, eixo, texto (vêm do currículo),
-- metodologia, conteúdo e observações. Conteúdo e observações podem ser completados depois em Diário › Conteúdos.
-- Confirmação de que o plano foi cumprido (professor, ou pedagogo que assistiu à aula ou recebeu o retorno do professor):
-- preenche o diário. O plano da semana seguinte só é criado depois de confirmado o da semana anterior. Aditiva.
alter table public.planos_semanais add column if not exists quadro jsonb not null default '[]';
alter table public.planos_semanais add column if not exists cumprido_em timestamptz;
alter table public.planos_semanais add column if not exists cumprido_por uuid references public.perfis(id);

-- Texto do diário a partir do quadro: "CÓDIGO – conteúdo" e "CÓDIGO – observação", uma linha por habilidade
create or replace function public.quadro_texto(p_quadro jsonb, p_campo text) returns text language sql immutable as $$
  select nullif(string_agg((q->>'c') || ' – ' || (q->>p_campo), E'\n' order by o), '')
  from jsonb_array_elements(coalesce(p_quadro, '[]')) with ordinality x(q, o) where coalesce(trim(q->>p_campo), '') <> ''
$$;

create or replace function public.pode_plano_semanal(p public.planos_semanais) returns boolean language sql stable security definer set search_path = public as $$
  select p.professor_id = auth.uid() or gere_turma(p.turma_id) or eh_admin()
$$;

-- Leva o conteúdo e as observações do quadro para as aulas do diário da semana (dias previstos no plano)
create or replace function public.quadro_para_diario(p_plano uuid) returns int language plpgsql security definer set search_path = public as $$
declare p planos_semanais; a jsonb; n int := 0; cont text; obs text;
begin
  select * into p from planos_semanais where id = p_plano;
  cont := quadro_texto(p.quadro, 'conteudo'); obs := quadro_texto(p.quadro, 'observacao');
  for a in select * from jsonb_array_elements(coalesce(p.aulas, '[]')) loop
    continue when coalesce(a->>'data', '') = '' or (a->>'data')::date > (now() at time zone 'America/Sao_Paulo')::date;
    begin
      insert into diario_aulas (turma_id, componente_id, data, aulas, conteudo, observacao, professor_id)
      values (p.turma_id, p.componente_id, (a->>'data')::date, greatest(1, least(6, coalesce((a->>'n')::int, 1))), cont, obs, p.professor_id)
      on conflict (turma_id, componente_id, data) do update set conteudo = excluded.conteudo, observacao = excluded.observacao, atualizado_em = now();
      n := n + 1;
    exception when others then null;  -- dia sem aula no calendário ou diário fechado: fica de fora
    end;
  end loop;
  return n;
end $$;

create or replace function public.confirmar_plano_semanal(p_plano uuid) returns int language plpgsql security definer set search_path = public as $$
declare p planos_semanais; n int;
begin
  select * into p from planos_semanais where id = p_plano;
  if p.id is null then raise exception 'Plano não encontrado.'; end if;
  if not pode_plano_semanal(p) then raise exception 'Só o professor do plano, o pedagogo da turma ou a administração confirmam.'; end if;
  if p.cumprido_em is not null then raise exception 'Este plano já foi confirmado.'; end if;
  if p.semana_inicio + 7 > (now() at time zone 'America/Sao_Paulo')::date then raise exception 'A confirmação fica disponível a partir da segunda-feira seguinte à semana do plano.'; end if;
  n := quadro_para_diario(p_plano);
  update planos_semanais set cumprido_em = now(), cumprido_por = auth.uid() where id = p_plano;
  return n;
end $$;

-- Diário › Conteúdos: atualiza conteúdo e observações do quadro (e o diário, se o plano já foi confirmado)
create or replace function public.atualizar_quadro_plano(p_plano uuid, p_quadro jsonb) returns void language plpgsql security definer set search_path = public as $$
declare p planos_semanais;
begin
  select * into p from planos_semanais where id = p_plano;
  if p.id is null or not pode_plano_semanal(p) then raise exception 'Sem permissão para alterar este plano.'; end if;
  update planos_semanais set quadro = p_quadro where id = p_plano;
  if p.cumprido_em is not null then perform quadro_para_diario(p_plano); end if;
end $$;

-- Novo plano semanal só depois de confirmado o anterior (mesma turma e componente)
create or replace function public.exigir_semana_anterior_cumprida() returns trigger language plpgsql security definer set search_path = public as $$
declare s date;
begin
  select semana_inicio into s from planos_semanais where turma_id = new.turma_id and componente_id = new.componente_id
    and semana_inicio < new.semana_inicio and cumprido_em is null order by semana_inicio desc limit 1;
  if s is not null then
    raise exception 'Confirme primeiro que o plano da semana de % foi cumprido (Plano semanal ou Diário › Conteúdos).', to_char(s, 'DD/MM/YYYY');
  end if;
  return new;
end $$;
drop trigger if exists exigir_semana_anterior on public.planos_semanais;
create trigger exigir_semana_anterior before insert on public.planos_semanais for each row execute function public.exigir_semana_anterior_cumprida();

grant execute on function public.quadro_texto(jsonb, text), public.confirmar_plano_semanal(uuid), public.atualizar_quadro_plano(uuid, jsonb) to authenticated;
revoke execute on function public.quadro_para_diario(uuid), public.pode_plano_semanal(public.planos_semanais) from public, anon, authenticated;
