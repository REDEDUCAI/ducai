-- DUCAI 0057: a DUCAI não tem ligação com nenhum outro sistema (decisão do usuário, 18/12/2026). Importação desativada.
revoke execute on function public.importar_alunos(uuid, int, jsonb) from authenticated, anon, public;
