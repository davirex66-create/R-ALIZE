#!/usr/bin/env bash
# Aplica las migraciones de supabase/ en un PostgreSQL local efímero y ejecuta
# las pruebas de seguridad (RLS, permisos, disparadores y RPC).
# Requiere los binarios de PostgreSQL (initdb, pg_ctl, psql). Uso: bash scripts/test-db.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
WORK="$(mktemp -d)"
RUNAS=()
if [ "$(id -u)" = "0" ]; then chown -R postgres "$WORK"; RUNAS=(runuser -u postgres --); fi
"${RUNAS[@]}" "$PGBIN/initdb" -D "$WORK/data" -U postgres -A trust >/dev/null
"${RUNAS[@]}" "$PGBIN/pg_ctl" -D "$WORK/data" -o "-p 55432 -k $WORK -c listen_addresses=''" -l "$WORK/log" -w start >/dev/null
trap '"${RUNAS[@]}" "$PGBIN/pg_ctl" -D "$WORK/data" -m fast stop >/dev/null; rm -rf "$WORK"' EXIT
PSQL=("${RUNAS[@]}" "$PGBIN/psql" -h "$WORK" -p 55432 -U postgres -d postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -f "$ROOT/supabase/tests/00_supabase_stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do echo "→ $(basename "$f")"; "${PSQL[@]}" -f "$f"; done
"${PSQL[@]}" -f "$ROOT/supabase/tests/10_rls_test.sql" 2>&1 | sed 's/^psql:[^ ]* NOTICE:  /  /'
