-- Nota 10: pontos pela CONDUTA marcada (pedido do usuário, 21/12/2026: pontuação sem interferência humana).
-- O professor marca a conduta; o banco define os pontos (o valor enviado pela tela é ignorado).
alter table public.registros_conduta add column if not exists conduta text;

create or replace function public.conduta_pontos(p text) returns int language sql immutable as $$
  select case p
    when 'participou' then 1 when 'entregou' then 1 when 'ajudou' then 3 when 'material' then 2 when 'exemplar' then 5
    when 'atraso' then -2 when 'nao_fez' then -2 when 'conversa' then -3 when 'combinados' then -4 when 'desrespeito' then -5
  end
$$;
grant execute on function public.conduta_pontos(text) to authenticated;

create or replace function public.conduta_define_pontos() returns trigger language plpgsql as $$
begin
  if new.tipo in ('positivo', 'negativo') then
    if public.conduta_pontos(new.conduta) is null then raise exception 'Escolha uma conduta da lista.'; end if;
    new.pontos := public.conduta_pontos(new.conduta);
    new.tipo := case when new.pontos > 0 then 'positivo' else 'negativo' end;
  elsif new.tipo = 'ocorrencia' then
    new.pontos := case new.gravidade when 'leve' then -5 when 'grave' then -8 when 'gravissima' then -10 end;
    if new.conduta is not null then raise exception 'Conduta só vale para registros positivos ou negativos.'; end if;
  elsif new.conduta is not null then
    raise exception 'Conduta só vale para registros positivos ou negativos.';
  end if;
  return new;
end $$;
drop trigger if exists conduta_define_pontos on public.registros_conduta;
create trigger conduta_define_pontos before insert or update of tipo, pontos, conduta on public.registros_conduta
  for each row execute function public.conduta_define_pontos();

-- Valores aprovados pelo usuário (21/12): positivas +1 a +5, negativas −2 a −5, ocorrências leve −5, grave −8, gravíssima −10.
-- NOT VALID: registros antigos (+1..+3, −1..−3, leve −2, grave −5) continuam como foram lançados.
alter table public.registros_conduta drop constraint if exists registros_conduta_check;
alter table public.registros_conduta add constraint registros_conduta_check check (
  (tipo = 'positivo' and pontos between 1 and 5 and gravidade is null and categoria is null)
  or (tipo = 'negativo' and pontos between -5 and -1 and gravidade is null and categoria is null)
  or (tipo = 'ocorrencia' and aluno_id is not null and categoria is null and conduta is null and ((gravidade = 'leve' and pontos = -5) or (gravidade = 'grave' and pontos = -8) or (gravidade = 'gravissima' and pontos = -10)))
  or (tipo = 'discriminacao' and aluno_id is not null and categoria is not null and gravidade is null and conduta is null and pontos = -15)
  or (tipo = 'conscientizacao' and aluno_id is null and gravidade is null and categoria is null and conduta is null and pontos = 5 and length(trim(coalesce(descricao, ''))) >= 10)) not valid;
select 'ok' resultado;
