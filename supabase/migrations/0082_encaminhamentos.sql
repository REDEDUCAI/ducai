-- Encaminhar aluno ao pedagógico (pedido do usuário, 21/12/2026): o professor encaminha (turma, aluno, motivo);
-- o pedagogo atende e registra a devolutiva no próprio encaminhamento, que volta ao professor.
-- O atendimento vira também uma intervenção pedagógica na ficha do aluno (tabela acompanhamentos).
create table if not exists public.encaminhamentos (
  id uuid primary key default gen_random_uuid(),
  turma_id uuid not null references public.turmas(id) on delete cascade,
  aluno_id uuid not null references public.alunos(id) on delete cascade,
  professor_id uuid not null default auth.uid() references public.perfis(id),
  motivo text not null check (length(trim(motivo)) >= 5),
  criado_em timestamptz not null default now(),
  devolutiva text,
  atendido_por uuid references public.perfis(id),
  atendido_em timestamptz,
  visto_professor boolean not null default false
);
create index if not exists encaminhamentos_turma on public.encaminhamentos (turma_id, criado_em);
alter table public.encaminhamentos enable row level security;
drop policy if exists enc_ler on public.encaminhamentos;
drop policy if exists enc_inserir on public.encaminhamentos;
drop policy if exists enc_alterar on public.encaminhamentos;
drop policy if exists enc_excluir on public.encaminhamentos;
create policy enc_ler on public.encaminhamentos for select to authenticated using (professor_id = auth.uid() or gere_turma(turma_id));
create policy enc_inserir on public.encaminhamentos for insert to authenticated with check (professor_id = auth.uid() and atua_na_turma(turma_id));
create policy enc_alterar on public.encaminhamentos for update to authenticated using (professor_id = auth.uid() or gere_turma(turma_id));
create policy enc_excluir on public.encaminhamentos for delete to authenticated using (professor_id = auth.uid() and devolutiva is null);
grant select, insert, update, delete on public.encaminhamentos to authenticated;

-- Regras: só o pedagogo/gestão responde; ao responder, grava quem e quando e cria a intervenção na ficha do aluno
create or replace function public.encaminhamento_regras() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.devolutiva is distinct from old.devolutiva then
      if not gere_turma(new.turma_id) then raise exception 'Só o pedagógico registra a devolutiva.'; end if;
      if length(trim(coalesce(new.devolutiva, ''))) < 5 then raise exception 'Escreva a devolutiva.'; end if;
      new.atendido_por := auth.uid(); new.atendido_em := now(); new.visto_professor := false;
      if old.devolutiva is null then
        insert into acompanhamentos (turma_id, aluno_id, objetivo, atividade, observacao, autor_id)
          values (new.turma_id, new.aluno_id, 'Atendimento a encaminhamento do professor', 'Motivo do encaminhamento: ' || new.motivo, new.devolutiva, auth.uid());
      end if;
    end if;
    if (new.motivo, new.aluno_id, new.turma_id, new.professor_id) is distinct from (old.motivo, old.aluno_id, old.turma_id, old.professor_id) and old.devolutiva is not null then
      raise exception 'Encaminhamento já atendido não pode ser alterado.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists encaminhamento_regras on public.encaminhamentos;
create trigger encaminhamento_regras before update on public.encaminhamentos for each row execute function public.encaminhamento_regras();
select 'ok' resultado;
