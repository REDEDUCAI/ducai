-- Piloto (decisão do usuário, 16/12/2026): só o administrador lota e autoriza. Futuro: a secretaria da rede insere os profissionais; direção só lota se a rede liberar.
alter table public.redes add column if not exists direcao_lota boolean not null default false;
create or replace function public.gere_estrutura(p_escola uuid) returns boolean language sql stable security definer set search_path = public as $$
  select public.eh_admin() or (public.tem_nivel(p_escola, array['gestao'])
    and coalesce((select r.direcao_lota from escolas e join redes r on r.id = e.rede_id where e.id = p_escola), false))
$$;
