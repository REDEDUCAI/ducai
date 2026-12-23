-- Pedagogo só recebe encaminhamentos das turmas vinculadas a ele, como supervisor ou orientador (usuário, 23/12/2026).
create or replace function public.pedagogo_vinculado(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(eh_admin() or (gere_turma(p_turma) and exists (select 1 from turmas t where t.id = p_turma and auth.uid() in (t.pedagogo_id, t.orientador_id))), false)
$$;
revoke execute on function public.pedagogo_vinculado(uuid) from public, anon;
grant execute on function public.pedagogo_vinculado(uuid) to authenticated;

alter policy enc_ler on public.encaminhamentos using (professor_id = auth.uid() or reencaminhado_por = auth.uid() or pedagogo_vinculado(turma_id));
alter policy enc_alterar on public.encaminhamentos using (professor_id = auth.uid() or pedagogo_vinculado(turma_id));

create or replace function public.encaminhamento_regras() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.devolutiva is distinct from old.devolutiva then
      if not (pedagogo_vinculado(new.turma_id) or (new.destino = 'coordenacao' and coordena_turma(new.turma_id))) then raise exception 'Só quem recebeu o encaminhamento registra a devolutiva.'; end if;
      if length(trim(coalesce(new.devolutiva, ''))) < 5 then raise exception 'Escreva a devolutiva.'; end if;
      new.atendido_por := auth.uid(); new.atendido_em := now(); new.visto_professor := false;
      if old.devolutiva is null then
        insert into acompanhamentos (turma_id, aluno_id, objetivo, atividade, observacao, autor_id)
          values (new.turma_id, new.aluno_id, 'Atendimento a encaminhamento do professor (' || case when new.destino = 'coordenacao' then 'coordenação' else 'pedagogo' end || ')', 'Motivo do encaminhamento: ' || new.motivo, new.devolutiva, auth.uid());
      end if;
    end if;
    if (new.motivo, new.aluno_id, new.turma_id, new.professor_id, new.destino) is distinct from (old.motivo, old.aluno_id, old.turma_id, old.professor_id, old.destino) and old.devolutiva is not null then
      raise exception 'Encaminhamento já atendido não pode ser alterado.';
    end if;
  end if;
  return new;
end $$;

create or replace function public.reencaminhar_encaminhamento(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare e encaminhamentos;
begin
  select * into e from encaminhamentos where id = p_id for update;
  if not found or not coalesce(pedagogo_vinculado(e.turma_id) or (e.destino = 'coordenacao' and coordena_turma(e.turma_id)), false) then
    raise exception 'Só quem recebeu o encaminhamento pode reencaminhar.';
  end if;
  if e.devolutiva is not null then raise exception 'Encaminhamento já atendido não pode ser reencaminhado.'; end if;
  update encaminhamentos set destino = case when e.destino = 'coordenacao' then 'pedagogo' else 'coordenacao' end,
    reencaminhado_por = auth.uid(), reencaminhado_em = now() where id = p_id;
end $$;
