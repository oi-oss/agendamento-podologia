#!/usr/bin/env bash
# Gera supabase/setup.sql (todas as migrações + dados iniciais) para colar no SQL Editor do Supabase.
set -euo pipefail
cd "$(dirname "$0")/.."
{
  echo "create schema if not exists extensions;"
  for f in supabase/migrations/*.sql; do cat "$f"; echo; done
  cat supabase/seed.sql
} > supabase/setup.sql
echo "supabase/setup.sql atualizado."
