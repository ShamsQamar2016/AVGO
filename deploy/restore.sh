#!/usr/bin/env bash
# Restores the database and the photos from one day's backup made by deploy/backup.sh.
# Everything in the database and the photo folder now is replaced by that day's copy.
#
#   sudo bash deploy/restore.sh               # lists the days that can be restored
#   sudo bash deploy/restore.sh 2026-12-08
set -euo pipefail

DIR="$(realpath -m "${BACKUP_DIR:-/var/backups/avgo}")"
cd "$(dirname "$0")/.."

DAY="${1:-}"
if [[ -z "$DAY" ]]; then
  echo "Usage: sudo bash deploy/restore.sh YYYY-MM-DD"
  echo "Backups in $DIR:"
  find "$DIR" -maxdepth 1 -name 'db-????-??-??.sql.gz' -printf '%f\n' 2> /dev/null | sed 's/^db-//; s/\.sql\.gz$//' | sort | sed 's/^/  /'
  exit 1
fi
DB="$DIR/db-$DAY.sql.gz"
PHOTOS="$DIR/uploads-$DAY"
if [[ ! -f "$DB" || ! -d "$PHOTOS" ]]; then
  echo "No backup for $DAY in $DIR." >&2
  exit 1
fi
gzip -t "$DB" || { echo "$DB is damaged." >&2; exit 1; }
command -v rsync > /dev/null || { echo "rsync is missing: apt install rsync" >&2; exit 1; }

read -r -p "The database and photos will be replaced with the copy of $DAY. Type yes to go on: " answer
[[ "$answer" == "yes" ]] || { echo "Cancelled."; exit 1; }

trap 'echo "Restore failed: the site is stopped. Fix the error above and run this again." >&2' ERR
docker compose stop api web
docker compose exec -T db dropdb -U avgo --if-exists avgo
docker compose exec -T db createdb -U avgo avgo
gunzip -c "$DB" | docker compose exec -T db psql -q -X -v ON_ERROR_STOP=1 -U avgo -d avgo > /dev/null
rsync -a --delete "$PHOTOS"/ "$(docker volume inspect -f '{{ .Mountpoint }}' avgo_uploads)"/
docker compose start api web
trap - ERR
echo "Restored the copy of $DAY."
