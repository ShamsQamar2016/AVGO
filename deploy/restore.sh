#!/usr/bin/env bash
# Restores the database and the photos from one day's backup made by deploy/backup.sh.
# Everything in the database and the photo folder now is replaced by that day's copy.
#
#   sudo bash deploy/restore.sh               # lists the days that can be restored
#   sudo bash deploy/restore.sh 2026-12-08
#
# Messages are in Uzbek: the server's owner reads them.
set -euo pipefail

DIR="$(realpath -m "${BACKUP_DIR:-/var/backups/avgo}")"
cd "$(dirname "$0")/.."

DAY="${1:-}"
if [[ -z "$DAY" ]]; then
  echo "Ishlatish: sudo bash deploy/restore.sh YYYY-MM-DD"
  echo "$DIR dagi zaxiralar:"
  find "$DIR" -maxdepth 1 -name 'db-????-??-??.sql.gz' -printf '%f\n' 2> /dev/null | sed 's/^db-//; s/\.sql\.gz$//' | sort | sed 's/^/  /'
  exit 1
fi
DB="$DIR/db-$DAY.sql.gz"
PHOTOS="$DIR/uploads-$DAY"
if [[ ! -f "$DB" || ! -d "$PHOTOS" ]]; then
  echo "$DIR da $DAY kungi zaxira yo'q." >&2
  exit 1
fi
gzip -t "$DB" || { echo "$DB buzilgan." >&2; exit 1; }
command -v rsync > /dev/null || { echo "rsync o'rnatilmagan: apt install rsync" >&2; exit 1; }

read -r -p "Baza va rasmlar $DAY kungi nusxa bilan almashtiriladi. Davom etish uchun «ha» deb yozing: " answer
[[ "$answer" == "ha" || "$answer" == "yes" ]] || { echo "Bekor qilindi."; exit 1; }

on_error() { echo "Tiklash xato bilan to'xtadi, sayt o'chiq. Yuqoridagi xatoni tuzatib, qayta ishga tushiring." >&2; }
trap on_error ERR
docker compose stop api web
docker compose exec -T db dropdb -U avgo --if-exists avgo
docker compose exec -T db createdb -U avgo avgo
gunzip -c "$DB" | docker compose exec -T db psql -q -X -v ON_ERROR_STOP=1 -U avgo -d avgo > /dev/null
rsync -a --delete "$PHOTOS"/ "$(docker volume inspect -f '{{ .Mountpoint }}' avgo_uploads)"/
docker compose start api web
trap - ERR
echo "$DAY kungi nusxa tiklandi."
