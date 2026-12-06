#!/usr/bin/env bash
# Applies every migration to a throwaway Postgres 16 container and runs the SQL
# test files. Requires Docker. Usage: npm run test:db
set -euo pipefail
cd "$(dirname "$0")/../.."

NAME=gks-db-test
docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" -e POSTGRES_PASSWORD=postgres postgres:16-alpine >/dev/null
trap 'docker rm -f "$NAME" >/dev/null 2>&1 || true' EXIT

# TCP check: the image's init-time temporary server only listens on the unix socket.
for _ in $(seq 1 60); do
  docker exec "$NAME" pg_isready -h 127.0.0.1 -U postgres -q && break
  sleep 1
done

run_sql() { docker exec -i "$NAME" psql -h 127.0.0.1 -U postgres -X -q -b -o /dev/null -v ON_ERROR_STOP=1 "$@"; }

echo "== shim"; run_sql < tests/db/00_supabase_shim.sql
for f in supabase/migrations/*.sql; do echo "== migrate $f"; run_sql < "$f"; done
# Later migrations seed the live catalogue. Security fixtures intentionally count
# their own products (including drafts). Clear seeded fixtures only in this
# throwaway container; all migrations have already been applied successfully.
run_sql <<'SQL'
truncate public.products,public.coupons,public.serviceable_pincodes cascade;
SQL
for f in tests/db/*.test.sql; do echo "== test $f"; run_sql < "$f" || { [ -n "${DEBUG_SQL:-}" ] && run_sql < "$DEBUG_SQL"; exit 1; }; done
echo "== concurrency"; source tests/db/concurrency.sh
echo "== barcode retry concurrency"; source tests/pos/concurrency.sh
echo "== QR payment concurrency"; source tests/pos/qr-concurrency.sh
echo "== cash tender concurrency"; source tests/pos/business-concurrency.sh
echo "ALL DB TESTS PASSED"
