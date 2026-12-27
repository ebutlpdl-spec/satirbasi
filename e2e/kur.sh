#!/bin/bash
# Tarayıcı testleri için boş bir yerel veritabanı kurar.
set -e
D="$(cd "$(dirname "$0")/.." && pwd)"
VT="${E2E_VT:-satirbasi_e2e}" # aynı anda iki test için ayrı ad verilebilir
pg() { if [ "$(id -u)" = 0 ]; then su postgres -c "$1"; else sudo -u postgres bash -c "$1"; fi; }
pg "pg_isready -q" || { service postgresql start >/dev/null; sleep 2; }
pg "dropdb --if-exists --force $VT; createdb $VT" 2>/dev/null
# Test saati sabitlenebilsin diye now() yerine tablodan okuyan bir fonksiyon konur.
SAAT="create table public.saat (t timestamptz); create function public.test_simdi() returns timestamptz language sql stable security definer as 'select coalesce((select max(t) from public.saat), pg_catalog.now())';"
{ cat "$D/supabase/test/taklit.sql"; echo "$SAAT"; sed 's/\bnow()/public.test_simdi()/g' "${SEMA:-$D/supabase/schema.sql}"; cat; } <<'S' | pg "psql -X -q -o /dev/null -v ON_ERROR_STOP=1 -d $VT" 2>&1 | grep -v NOTICE || true
do $$ begin if not exists (select 1 from pg_roles where rolname = 'satirbasi_e2e') then create role satirbasi_e2e login superuser password 'e2e'; end if; end $$;
S
