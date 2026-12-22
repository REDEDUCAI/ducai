-- DUCAI 0262 (usuário, 22/12/2026): código do aluno por prova = inicial do nome + nº da chamada + inicial do último
-- sobrenome, hífen e 2 caracteres sorteados (ex.: M12S-K7). Os códigos já gerados (e impressos) não mudam.
create or replace function public.codigo_do_aluno() returns trigger language plpgsql security definer set search_path = public as $$
declare a alunos; partes text[]; base text; novo text; i int;
  letras constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- sem 0, O, 1 e I, que se confundem no papel
begin
  select * into a from alunos where id = new.aluno_id;
  partes := regexp_split_to_array(btrim(regexp_replace(
    translate(upper(a.nome), 'ÁÀÂÃÄáàâãäÉÈÊËéèêëÍÌÎÏíìîïÓÒÔÕÖóòôõöÚÙÛÜúùûüÇçÑñ', 'AAAAAAAAAAEEEEEEEEIIIIIIIIOOOOOOOOOOUUUUUUUUCCNN'),
    '[^A-Z ]', '', 'g')), '\s+');
  base := coalesce(nullif(left(partes[1], 1), ''), 'X') || coalesce(a.numero, 0)::text
       || coalesce(nullif(left(partes[array_length(partes, 1)], 1), ''), 'X');
  for i in 1 .. 200 loop
    novo := base || '-' || substr(letras, 1 + floor(random() * 32)::int, 1) || substr(letras, 1 + floor(random() * 32)::int, 1);
    -- único em todas as provas: é só pelo código que a prova online e a câmera acham o aluno
    if not exists (select 1 from provas_alunos where codigo = novo) then new.codigo := novo; return new; end if;
  end loop;
  return new; -- fica o código aleatório padrão
end $$;
drop trigger if exists codigo_do_aluno on public.provas_alunos;
create trigger codigo_do_aluno before insert on public.provas_alunos for each row execute function public.codigo_do_aluno();
select 'ok' as resultado;
