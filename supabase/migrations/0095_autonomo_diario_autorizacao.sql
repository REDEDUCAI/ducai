-- DUCAI 0095 (pedidos do usuário, 22/12/2026), conta autônoma:
-- 1) diário na turma própria: frequência, conteúdos e notas sem trava de trimestre, sem fechamento pelo pedagogo
--    e a partir de 1 avaliação. Nas turmas da rede as regras não mudam.
-- 2) autorização automática do professor autônomo que cumprir os requisitos do cadastro.
-- 3) turmas.timbre_rede: plano e avaliações da turma própria com a logo da rede da escola escolhida.

create or replace function public.turma_propria(p_turma uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from turmas where id = p_turma and dono_id is not null)
$$;
revoke execute on function public.turma_propria(uuid) from public, anon;
grant execute on function public.turma_propria(uuid) to authenticated;

CREATE OR REPLACE FUNCTION public.diario_aula_regras()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; rede uuid; tri int; ev text; propria boolean;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  rede := rede_da_turma(r.turma_id);
  propria := turma_propria(r.turma_id);
  if tg_op <> 'DELETE' then
    if new.data > hoje_turma(new.turma_id) then raise exception 'A aula só pode ser registrada no dia ou depois dele.'; end if;
    if rede is not null and not propria then
      tri := tri_da_data(new.turma_id, new.data);
      if tri is null then raise exception 'A data % está fora dos trimestres do calendário escolar.', to_char(new.data, 'DD/MM/YYYY'); end if;
      select titulo into ev from calendario_eventos where rede_id = rede and new.data between inicio and fim
        and tipo in ('feriado', 'recesso', 'ferias', 'planejamento', 'conselho', 'recuperacao', 'reuniao') limit 1;
      if ev is not null then raise exception 'Dia sem aula no calendário escolar: %.', ev; end if;
      if extract(isodow from new.data) in (6, 7) and not exists (select 1 from calendario_eventos where rede_id = rede and new.data between inicio and fim and tipo in ('marco', 'avaliacao', 'outro')) then
        raise exception 'Sábado ou domingo só conta se for dia letivo no calendário escolar.'; end if;
    end if;
  end if;
  if rede is not null and not propria then
    tri := tri_da_data(r.turma_id, r.data);
    if tri is not null and diario_travado(r.turma_id, r.componente_id, extract(year from r.data)::int, tri) then
      raise exception 'O diário do %º trimestre está fechado. Peça ao pedagogo para desbloquear.', tri; end if;
  end if;
  return r;
end $function$
;
CREATE OR REPLACE FUNCTION public.diario_travado(p_turma uuid, p_comp uuid, p_ano integer, p_tri integer)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with t as (select * from trimestres where rede_id = rede_da_turma(p_turma) and ano_letivo = p_ano and numero = p_tri),
       f as (select estado from diario_fechamentos where turma_id = p_turma and componente_id = p_comp and ano_letivo = p_ano and trimestre = p_tri)
  select case
    when turma_propria(p_turma) then false
    when (select trava from t) = 'bloqueado' then true
    when (select estado from f) = 'conferido' then true
    when (select estado from f) = 'desbloqueado' or (select trava from t) = 'liberado' then false
    else coalesce((select hoje_turma(p_turma) > t.fim + coalesce(r.dias_encerramento, 7) from t join redes r on r.id = t.rede_id), false)
  end
$function$
;
CREATE OR REPLACE FUNCTION public.notas_av_minimo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; n int;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  select count(*) into n from notas_avaliacoes where turma_id = r.turma_id and componente_id = r.componente_id and ano_letivo = r.ano_letivo and trimestre = r.trimestre;
  if n between 1 and 2 and not turma_propria(r.turma_id) then raise exception 'O trimestre precisa de no mínimo 3 avaliações (Regimento, art. 125, I).'; end if;
  return null;
end $function$
;
CREATE OR REPLACE FUNCTION public.salvar_avaliacoes(p_turma uuid, p_comp uuid, p_ano integer, p_tri integer, p_lista jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare x jsonb; i int := 0; ids uuid[] := '{}';
begin
  if jsonb_array_length(p_lista) < 1 then raise exception 'Crie pelo menos 1 avaliação.'; end if;
  if jsonb_array_length(p_lista) < 3 and not turma_propria(p_turma) then raise exception 'Crie no mínimo 3 avaliações (Regimento, art. 125, I).'; end if;
  if jsonb_array_length(p_lista) > 6 then raise exception 'Cada trimestre pode ter no máximo 6 avaliações.'; end if;
  for x in select * from jsonb_array_elements(p_lista) loop
    if x->>'id' is not null then ids := ids || (x->>'id')::uuid; end if;
  end loop;
  delete from notas_avaliacoes where turma_id = p_turma and componente_id = p_comp and ano_letivo = p_ano and trimestre = p_tri and not (id = any(ids));
  for x in select * from jsonb_array_elements(p_lista) loop
    i := i + 1;
    if x->>'id' is not null then
      update notas_avaliacoes set ordem = i, nome = x->>'nome', tipo = nullif(x->>'tipo', ''), data = nullif(x->>'data', '')::date, valor = (x->>'valor')::numeric
       where id = (x->>'id')::uuid and turma_id = p_turma and componente_id = p_comp;
    else
      insert into notas_avaliacoes (turma_id, componente_id, ano_letivo, trimestre, ordem, nome, tipo, data, valor, origem)
      values (p_turma, p_comp, p_ano, p_tri, i, x->>'nome', nullif(x->>'tipo', ''), nullif(x->>'data', '')::date, (x->>'valor')::numeric, coalesce(x->>'origem', 'manual'));
    end if;
  end loop;
end $function$
;
CREATE OR REPLACE FUNCTION public.alertas_diario()
 RETURNS TABLE(turma_id uuid, turma text, componente_id uuid, componente text, freq_baixa integer, nota_baixa integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with pares as (
    select v.turma_id, v.componente_id from vinculos v where v.professor_id = auth.uid()
    union select turma_id, componente_id from notas_avaliacoes where gere_turma(turma_id)
    union select turma_id, componente_id from diario_aulas where gere_turma(turma_id)
  ),
  freq as (
    select p.turma_id, p.componente_id, al.id aluno_id, sum(a.aulas) aulas, coalesce(sum(f.faltas), 0) faltas
      from pares p join diario_aulas a on a.turma_id = p.turma_id and a.componente_id = p.componente_id
      join alunos al on al.turma_id = p.turma_id and al.ativo
      left join diario_faltas f on f.aula_id = a.id and f.aluno_id = al.id
     group by 1, 2, 3
  ),
  tri as (
    select p.turma_id, p.componente_id, l.aluno_id, av.trimestre, sum(greatest(l.nota, coalesce(pa.nota, 0))) soma, count(*) n,
           (select count(*) from notas_avaliacoes x where x.turma_id = p.turma_id and x.componente_id = p.componente_id and x.trimestre = av.trimestre and x.ano_letivo = av.ano_letivo) total_av
      from pares p join notas_avaliacoes av on av.turma_id = p.turma_id and av.componente_id = p.componente_id
      join notas_lancamentos l on l.avaliacao_id = av.id
      left join notas_paralela pa on pa.avaliacao_id = av.id and pa.aluno_id = l.aluno_id
     group by 1, 2, 3, 4, av.ano_letivo
  ),
  baixa as (
    select t.turma_id, t.componente_id, t.aluno_id from tri t
      left join notas_recuperacao r on r.turma_id = t.turma_id and r.componente_id = t.componente_id and r.trimestre = t.trimestre and r.aluno_id = t.aluno_id
     where t.n = t.total_av and greatest(t.soma, coalesce(r.nota, 0)) < pontos_trimestre(t.trimestre) * 0.6
  )
  select p.turma_id, tu.nome, p.componente_id, c.nome,
         (select count(*) from freq f where f.turma_id = p.turma_id and f.componente_id = p.componente_id and f.aulas > 0 and (f.aulas - f.faltas)::numeric / f.aulas < 0.75)::int,
         (select count(distinct b.aluno_id) from baixa b where b.turma_id = p.turma_id and b.componente_id = p.componente_id)::int
    from pares p join turmas tu on tu.id = p.turma_id and tu.dono_id is null join componentes c on c.id = p.componente_id
$function$;

-- Autorização automática. Requisitos: cadastro público de professor em uso individual (sem escola), e-mail confirmado,
-- CPF e nascimento validados e termo de proteção de dados aceito. Só dispara quando a própria pessoa completa um dos
-- requisitos: se o administrador bloquear a conta (voltar para "Aguardando autorização"), ela não se libera sozinha.
create or replace function public.cumpre_requisitos_autonomo(p perfis) returns boolean language sql stable security definer set search_path = public, auth as $$
  select p.papel = 'pendente' and p.modo_trabalho = 'autonomo' and p.funcao_solicitada = 'professor'
    and p.escola_solicitada is null and p.escola_id is null
    and p.cpf_hash is not null and p.nascimento is not null and p.lgpd_aceite_em is not null
    and exists (select 1 from auth.users u where u.id = p.id and u.email_confirmed_at is not null)
$$;
revoke execute on function public.cumpre_requisitos_autonomo(perfis) from public, anon, authenticated;

create or replace function public.autorizar_autonomo() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.papel = 'pendente' and (old.cpf_hash is null or old.lgpd_aceite_em is null) and cumpre_requisitos_autonomo(new) then
    update perfis set papel = 'professor' where id = new.id;
  end if;
  return null;
end $$;
revoke execute on function public.autorizar_autonomo() from public, anon, authenticated;
drop trigger if exists zz_autorizar_autonomo on public.perfis;
create trigger zz_autorizar_autonomo after update of cpf_hash, lgpd_aceite_em on public.perfis for each row execute function public.autorizar_autonomo();

alter table public.turmas add column if not exists timbre_rede boolean not null default true;

-- Contas que já cumpriam tudo e esperavam autorização
with l as (update public.perfis p set papel = 'professor' where public.cumpre_requisitos_autonomo(p) returning 1)
select 'ok' as resultado, count(*) as contas_liberadas from l;
