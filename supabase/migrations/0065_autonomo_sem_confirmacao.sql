-- Uso autônomo (pedido do usuário, 19/12/2026): turmas próprias (turmas.dono_id) não têm diário, frequência nem chamada,
-- então o plano semanal da semana seguinte não depende da confirmação de plano cumprido. Aditiva.
create or replace function public.exigir_semana_anterior_cumprida() returns trigger language plpgsql security definer set search_path = public as $$
declare s date;
begin
  if exists (select 1 from turmas where id = new.turma_id and dono_id is not null) then return new; end if;
  select semana_inicio into s from planos_semanais where turma_id = new.turma_id and componente_id = new.componente_id
    and semana_inicio < new.semana_inicio and cumprido_em is null order by semana_inicio desc limit 1;
  if s is not null then
    raise exception 'Confirme primeiro que o plano da semana de % foi cumprido (Plano semanal ou Diário › Conteúdos).', to_char(s, 'DD/MM/YYYY');
  end if;
  return new;
end $$;
