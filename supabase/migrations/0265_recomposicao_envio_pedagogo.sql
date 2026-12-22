-- Plano de recomposição: nas escolas da rede o professor envia ao pedagogo, que aprova ou devolve (pedido do usuário, 22/12/2026).
alter table public.intervencoes
  add column if not exists envio text not null default 'nao' check (envio in ('nao', 'enviado', 'devolvido', 'aprovado')),
  add column if not exists obs_pedagogo text,
  add column if not exists enviado_em timestamptz,
  add column if not exists decidido_em timestamptz,
  add column if not exists decidido_por uuid;

create or replace function public.recomposicao_envio() returns trigger language plpgsql security definer set search_path = public as $$
declare mudou boolean;
begin
  if tg_op = 'INSERT' then
    new.envio := 'nao'; new.obs_pedagogo := null; new.enviado_em := null; new.decidido_em := null; new.decidido_por := null;
    return new;
  end if;
  mudou := (new.habilidade, new.habilidades, new.titulo, new.motivo, new.objetivo, new.estrategia, new.atividade, new.recursos, new.verificacao)
    is distinct from (old.habilidade, old.habilidades, old.titulo, old.motivo, old.objetivo, old.estrategia, old.atividade, old.recursos, old.verificacao);
  new.enviado_em := old.enviado_em; new.decidido_em := old.decidido_em; new.decidido_por := old.decidido_por;
  if new.envio is distinct from old.envio and new.envio in ('aprovado', 'devolvido') then
    if not public.gere_turma(old.turma_id) or auth.uid() is not distinct from old.autor_id then raise exception 'Só o pedagogo da turma aprova ou devolve.'; end if;
    if old.envio <> 'enviado' or mudou then raise exception 'O plano mudou: abra a página novamente.'; end if;
    if new.envio = 'devolvido' and coalesce(trim(new.obs_pedagogo), '') = '' then raise exception 'Escreva a observação antes de devolver.'; end if;
    new.decidido_em := now(); new.decidido_por := auth.uid();
    return new;
  end if;
  new.obs_pedagogo := old.obs_pedagogo;
  if new.envio = 'enviado' and old.envio <> 'enviado' then
    if exists (select 1 from turmas where id = old.turma_id and dono_id is not null) then raise exception 'Na Conta Pessoal não há envio ao pedagogo.'; end if;
    new.enviado_em := now();
  elsif mudou and old.envio in ('enviado', 'aprovado') then new.envio := 'nao'; -- mudou o texto: enviar de novo
  else new.envio := old.envio;
  end if;
  return new;
end $$;
revoke execute on function public.recomposicao_envio() from public, anon, authenticated;
drop trigger if exists recomposicao_envio on public.intervencoes;
create trigger recomposicao_envio before insert or update on public.intervencoes for each row execute function public.recomposicao_envio();
