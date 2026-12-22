#!/usr/bin/env bash
# Cria um banco novo, aplica todas as migrations e roda os testes. Usa PGHOST/PGPORT/PGUSER do ambiente.
# Só dados fictícios. Nunca aponte para o banco da DUCAI.
set -euo pipefail
cd "$(dirname "$0")/../.."
case "${PGHOST:-}" in *supabase*) echo "Este teste nunca roda no banco da DUCAI."; exit 1;; esac
psql -q -d postgres -c 'drop database if exists ducai_teste' -c 'create database ducai_teste'
export PGDATABASE=ducai_teste PGOPTIONS='-c client_min_messages=warning'
psql -q -v ON_ERROR_STOP=1 -f tests/banco/0-supabase-minimo.sql
for f in supabase/migrations/*.sql; do
  case "$f" in
    *0021_*) psql -q -v ON_ERROR_STOP=1 -f tests/banco/1-censo-ficticio.sql;;
    *0033_*) continue;; # datas da rede estadual: depende de redes que só existem no banco real
  esac
  psql -q -1 -v ON_ERROR_STOP=1 -f "$f" >/dev/null || { echo "FALHOU a migration $f"; exit 1; }
done
psql -q -v ON_ERROR_STOP=1 -f tests/banco/2-testes.sql
