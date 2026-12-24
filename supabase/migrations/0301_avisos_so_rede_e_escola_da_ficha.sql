-- DUCAI 0301 (aprovado pelo usuário em 24/12/2026).
-- 1) Avisos da escola e Painel da rede contam só turmas da rede: as da Conta Pessoal (com dono) ficam de fora.
--    Ajusta a definição em vigor (como na 0283), sem perder o filtro das turmas de teste.
do $m$
declare f text; g text;
begin
  f := pg_get_functiondef('public.inconsistencias(uuid,integer)'::regprocedure);
  f := replace(f, 'not ilike ''%teste%'' and not exists', 'not ilike ''%teste%'' and t.dono_id is null and not exists');
  f := replace(f, 'not ilike ''%teste%'' and a.ativo', 'not ilike ''%teste%'' and t.dono_id is null and a.ativo');
  f := replace(f, 'and not exists (select 1 from conselhos_classe', 'and t.dono_id is null and not exists (select 1 from conselhos_classe');
  if (length(f) - length(replace(f, 'dono_id', ''))) / 7 <> 9 then raise exception 'inconsistencias mudou: revisar o filtro.'; end if;
  g := pg_get_functiondef('public.painel_rede(uuid,integer)'::regprocedure);
  g := replace(g, 'where a.ativo and', 'where a.ativo and t.dono_id is null and');
  g := replace(g, 'from turmas t where t.escola_id in (select id from esc))', 'from turmas t where t.dono_id is null and t.escola_id in (select id from esc))');
  if (length(g) - length(replace(g, 'dono_id', ''))) / 7 <> 2 then raise exception 'painel_rede mudou: revisar o filtro.'; end if;
  execute f; execute g;
end $m$;

-- 2) Só a secretaria escolar (ou o admin / gestão) muda a escola de uma ficha de professor.
create or replace function public.trava_escola_ficha() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.escola_id is not null and new.escola_id is distinct from old.escola_id
     and auth.uid() is not null
     and not (eh_admin() or tem_nivel(old.escola_id, array['secretaria','gestao'])) then
    raise exception 'Só a secretaria escolar troca a escola da ficha.';
  end if;
  return new;
end $$;
drop trigger if exists trava_escola_ficha on public.fichas_professores;
create trigger trava_escola_ficha before update on public.fichas_professores for each row execute function public.trava_escola_ficha();
revoke execute on function public.trava_escola_ficha() from public, anon;
