-- Pedido do usuário (17/12/2026): pedagogo orientador escolar por turma (igual ao supervisor),
-- caso de discriminação encaminhado à orientação escolar já no registro,
-- relatório semanal de ocorrências (segunda a domingo da semana anterior) para a orientação.
alter table public.turmas add column if not exists orientador_id uuid references public.perfis(id);

create or replace function public.encaminhar_discriminacao() returns trigger language plpgsql as $$
begin
  if new.tipo = 'discriminacao' and new.encaminhado_em is null then
    new.encaminhado_em := now();
    new.encaminhado_por := new.registrado_por;
    new.encaminhamento := coalesce(nullif(trim(new.encaminhamento), ''), 'Encaminhado à orientação escolar no momento do registro.');
  end if;
  return new;
end $$;
drop trigger if exists encaminhar_discriminacao on public.registros_conduta;
create trigger encaminhar_discriminacao before insert on public.registros_conduta for each row execute function public.encaminhar_discriminacao();

update public.registros_conduta set encaminhado_em = criado_em, encaminhado_por = registrado_por,
  encaminhamento = 'Encaminhado à orientação escolar no momento do registro.'
  where tipo = 'discriminacao' and encaminhado_em is null;
select 'ok' resultado;
