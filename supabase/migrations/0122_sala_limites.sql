-- DUCAI 0122 (planos aprovados pelo usuário em 22/12/2026): limites da DUCAI Sala por plano, pelo controle central (0097).
-- Enquanto os limites estiverem desligados, limite_plano devolve nulo e nada muda.
-- A trava só barra atividade nova: o que já foi salvo continua disponível para abrir, editar e jogar.
create or replace function public.sala_limite_atividades() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not new.modelo then perform barrar_limite('sala_atividades', (select count(*) from sala_atividades where autor_id = new.autor_id and not modelo)); end if;
  return new;
end $$;
revoke execute on function public.sala_limite_atividades() from public, anon, authenticated;
drop trigger if exists sala_limite_atividades on public.sala_atividades;
create trigger sala_limite_atividades before insert on public.sala_atividades for each row execute function public.sala_limite_atividades();
-- Modelos prontos: só para planos que os incluem (0 = não incluído; nulo = sem limite)
drop policy if exists sala_ler on public.sala_atividades;
create policy sala_ler on public.sala_atividades for select to authenticated
  using (autor_id = auth.uid() or (modelo and (select public.limite_plano('sala_modelos')) is distinct from 0));
