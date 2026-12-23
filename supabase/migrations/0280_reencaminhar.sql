-- Reencaminhamento (pedido do usuário, 23/12/2026): o pedagógico não encaminha; recebe, atende, dá o retorno
-- ou reencaminha o que recebeu (pedagogo <-> coordenador de turno).
alter table public.encaminhamentos add column if not exists reencaminhado_por uuid references public.perfis(id);
alter table public.encaminhamentos add column if not exists reencaminhado_em timestamptz;

create or replace function public.reencaminhar_encaminhamento(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare e encaminhamentos;
begin
  select * into e from encaminhamentos where id = p_id for update;
  if not found or not coalesce(gere_turma(e.turma_id) or (e.destino = 'coordenacao' and coordena_turma(e.turma_id)), false) then
    raise exception 'Só quem recebeu o encaminhamento pode reencaminhar.';
  end if;
  if e.devolutiva is not null then raise exception 'Encaminhamento já atendido não pode ser reencaminhado.'; end if;
  update encaminhamentos set destino = case when e.destino = 'coordenacao' then 'pedagogo' else 'coordenacao' end,
    reencaminhado_por = auth.uid(), reencaminhado_em = now() where id = p_id;
end $$;
revoke execute on function public.reencaminhar_encaminhamento(uuid) from public, anon;
grant execute on function public.reencaminhar_encaminhamento(uuid) to authenticated;
