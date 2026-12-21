-- Encaminhamento ao pedagogo OU ao coordenador (pedido do usuário, 21/12/2026): o professor escolhe o destino;
-- o coordenador de turno lê, atende e faz a devolutiva dos encaminhados a ele.
alter table public.encaminhamentos add column if not exists destino text not null default 'pedagogo';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'encaminhamentos_destino_check') then
    alter table public.encaminhamentos add constraint encaminhamentos_destino_check check (destino in ('pedagogo', 'coordenacao'));
  end if;
end $$;
drop policy if exists enc_coordenacao_ler on public.encaminhamentos;
drop policy if exists enc_coordenacao_alterar on public.encaminhamentos;
create policy enc_coordenacao_ler on public.encaminhamentos for select to authenticated using (destino = 'coordenacao' and public.coordena_turma(turma_id));
create policy enc_coordenacao_alterar on public.encaminhamentos for update to authenticated using (destino = 'coordenacao' and public.coordena_turma(turma_id));

create or replace function public.encaminhamento_regras() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.devolutiva is distinct from old.devolutiva then
      if not (gere_turma(new.turma_id) or (new.destino = 'coordenacao' and coordena_turma(new.turma_id))) then raise exception 'Só o pedagógico ou a coordenação registra a devolutiva.'; end if;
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
select (select count(*) from information_schema.columns where table_name = 'encaminhamentos' and column_name = 'destino') as coluna,
       (select count(*) from pg_policies where policyname like 'enc_coordenacao%') as politicas;
