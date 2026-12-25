-- DUCAI 0361 (25/12/2026): o relatório do professor na Expedição vinha vazio. A 0351 passou a liberar a leitura coluna
-- por coluna e as colunas criadas depois (0353 e 0358) ficaram sem permissão, derrubando a consulta inteira.
grant select (aparelho, bloqueios, erros, sem_dados) on public.expedicao_participantes to authenticated;
