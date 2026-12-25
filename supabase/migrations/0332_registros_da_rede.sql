-- DUCAI 0332 (REGRA ABSOLUTA do usuário, 25/12/2026): quando um profissional deixa a rede, o que ele
-- inseriu, criou ou editou nunca some. Conta que fez parte de uma rede não é apagada (só bloqueada).
alter table public.perfis add column if not exists foi_da_rede boolean not null default false;

create or replace function public.marcar_rede_perfil() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.foi_da_rede := new.foi_da_rede or (tg_op = 'UPDATE' and old.foi_da_rede)
    or (new.papel <> 'pendente' and exists (select 1 from escolas e where e.id = new.escola_id and e.modo = 'institucional'));
  return new;
end $$;
create or replace function public.marcar_rede_vinculo() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'vinculos' then
    update perfis set foi_da_rede = true where id = new.professor_id and not foi_da_rede and exists (select 1 from turmas t where t.id = new.turma_id and t.dono_id is null);
  else
    update perfis set foi_da_rede = true where id = new.perfil_id and not foi_da_rede;
  end if;
  return null;
end $$;
-- Trava no banco: vale para a retaguarda, para qualquer função nova e até para o painel do Supabase
create or replace function public.guardar_conta_da_rede() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.foi_da_rede then
    raise exception 'Esta conta já fez parte de uma rede: os registros dela ficam. Bloqueie em vez de excluir.' using errcode = 'check_violation';
  end if;
  return old;
end $$;
revoke execute on function public.marcar_rede_perfil(), public.marcar_rede_vinculo(), public.guardar_conta_da_rede() from public, anon, authenticated;

drop trigger if exists aa_foi_da_rede on public.perfis;
create trigger aa_foi_da_rede before insert or update on public.perfis for each row execute function public.marcar_rede_perfil();
drop trigger if exists aa_conta_da_rede on public.perfis;
create trigger aa_conta_da_rede before delete on public.perfis for each row execute function public.guardar_conta_da_rede();
drop trigger if exists zz_foi_da_rede on public.lotacoes;
create trigger zz_foi_da_rede after insert or update on public.lotacoes for each row execute function public.marcar_rede_vinculo();
drop trigger if exists zz_foi_da_rede on public.semed_membros;
create trigger zz_foi_da_rede after insert or update on public.semed_membros for each row execute function public.marcar_rede_vinculo();
drop trigger if exists zz_foi_da_rede on public.vinculos;
create trigger zz_foi_da_rede after insert or update on public.vinculos for each row execute function public.marcar_rede_vinculo();

-- Quem já está (ou deixou registro) na rede
update public.perfis p set foi_da_rede = true where not p.foi_da_rede and (
  exists (select 1 from lotacoes l where l.perfil_id = p.id) or exists (select 1 from semed_membros s where s.perfil_id = p.id)
  or exists (select 1 from vinculos v join turmas t on t.id = v.turma_id where v.professor_id = p.id and t.dono_id is null)
  or exists (select 1 from turma_atividades a join turmas t on t.id = a.turma_id where a.autor_id = p.id and t.dono_id is null)
  or (p.papel <> 'pendente' and exists (select 1 from escolas e where e.id = p.escola_id and e.modo = 'institucional')));

-- Quem saiu da turma não apaga o encaminhamento que fez
drop policy if exists enc_excluir on public.encaminhamentos;
create policy enc_excluir on public.encaminhamentos for delete to authenticated
  using (professor_id = auth.uid() and devolutiva is null and (atua_na_turma(turma_id) or dona_da_turma(turma_id)));

-- Limpeza por falta de pagamento (Conta Pessoal): não apaga biblioteca nem documentos de quem foi da rede
create or replace function public.excluir_excedente(p_perfil uuid) returns void language plpgsql security definer set search_path = public as $$
declare t record; escolas_ uuid[] := '{}'; n int := 0; lim_t int; lim_e int; lim int; minhas uuid[]; rede boolean;
  gratis_ jsonb := (select jsonb_object_agg(recurso, gratis) from planos_limites);
begin
  lim_t := (gratis_ ->> 'turmas')::int; lim_e := (gratis_ ->> 'escolas')::int;
  for t in select id, escola_id from turmas where dono_id = p_perfil and not arquivada order by criado_em desc, id loop
    if (lim_t is null or n < lim_t) and (lim_e is null or t.escola_id = any(escolas_) or cardinality(escolas_) < lim_e) then
      n := n + 1; if not t.escola_id = any(escolas_) then escolas_ := escolas_ || t.escola_id; end if;
    else update turmas set arquivada = true where id = t.id; end if;
  end loop;
  minhas := array(select id from turmas where dono_id = p_perfil);
  lim := (gratis_ ->> 'provas_turma_trimestre')::int;
  if lim is not null then
    delete from provas where id in (select id from (select id, row_number() over (partition by turma_id, trimestre order by criado_em desc, id) k
      from provas where turma_id = any(minhas)) x where k > lim);
  end if;
  if (gratis_ ->> 'conquistas')::int = 0 then delete from turma_atividades where turma_id = any(minhas); end if;
  if (gratis_ ->> 'evidencias')::int = 0 then delete from evidencias where turma_id = any(minhas); end if;
  if (gratis_ ->> 'recomposicao')::int = 0 then delete from intervencoes where turma_id = any(minhas); end if;
  if (gratis_ ->> 'coerencia')::int = 0 then delete from coerencia_decisoes where turma_id = any(minhas); end if;
  rede := exists (select 1 from perfis p left join escolas e on e.id = p.escola_id where p.id = p_perfil and p.escola_id is not null and e.modo is distinct from 'avulsa')
    or exists (select 1 from semed_membros where perfil_id = p_perfil)
    or exists (select 1 from perfis where id = p_perfil and foi_da_rede);
  if rede then return; end if;
  lim := (gratis_ ->> 'sala_atividades')::int;
  if lim is not null then
    delete from sala_atividades where id in (select id from sala_atividades where autor_id = p_perfil and not modelo order by atualizado_em desc, id offset lim);
  end if;
  if (gratis_ ->> 'documentos')::int = 0 then
    delete from documentos where dono_id = p_perfil;
    delete from documento_pastas where dono_id = p_perfil;
  end if;
end $$;
