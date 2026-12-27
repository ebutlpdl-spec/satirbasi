#!/bin/bash
# Şemayı boş bir PostgreSQL veritabanında test eder (bulut bilgisayarında).
# Kullanım: bash supabase/test/calistir.sh
set -e
DIZIN="$(cd "$(dirname "$0")" && pwd)"
VT=satirbasi_test
PSQL="psql -X -q -t -o /dev/null -v ON_ERROR_STOP=1"
# postgres kullanıcısı olarak çalıştır (root ise su, değilse sudo).
pg() { if [ "$(id -u)" = 0 ]; then su postgres -c "$1"; else sudo -u postgres bash -c "$1"; fi; }
pg "dropdb --if-exists $VT" >/dev/null
pg "createdb $VT"
# Dosyalar standart girdiden verilir: postgres kullanıcısı proje klasörünü
# okuyamayabilir (GitHub Actions'ta ev dizini başkalarına kapalı).
pg "$PSQL -d $VT" < "$DIZIN/taklit.sql"
pg "$PSQL -d $VT" < "$DIZIN/../schema.sql"
# İkinci kez çalıştırmak da hata vermemeli.
pg "$PSQL -d $VT" < "$DIZIN/../schema.sql"
pg "$PSQL -d $VT" < "$DIZIN/testler.sql"
# Bildirim imzaları bağımsız bir kütüphaneyle (Node) doğrulanır.
pg "psql -X -q -t -A -v ON_ERROR_STOP=1 -d $VT" < "$DIZIN/imza.sql" | node "$DIZIN/imza.mjs"
# Eski sürümden (kişi başına tek oda) yükseltme: odalar ve üyelikler korunmalı.
pg "dropdb --if-exists $VT; createdb $VT" >/dev/null 2>&1
pg "$PSQL -d $VT" < "$DIZIN/taklit.sql"
pg "$PSQL -d $VT" < "$DIZIN/sema_1_2.sql"
pg "$PSQL -d $VT" < "$DIZIN/yukseltme_once.sql"
pg "$PSQL -d $VT" < "$DIZIN/../schema.sql"
pg "$PSQL -d $VT" < "$DIZIN/yukseltme_sonra.sql"
