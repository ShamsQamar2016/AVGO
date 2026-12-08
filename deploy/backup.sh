#!/usr/bin/env bash
# Daily backup of the database and the uploaded photos, run on the server.
#
#   sudo bash deploy/backup.sh
#   sudo crontab -e   ->   30 3 * * * bash /opt/avgo/deploy/backup.sh >> /var/log/avgo-backup.log 2>&1
#
# Each run writes BACKUP_DIR/db-DATE.sql.gz (a compressed SQL dump) and BACKUP_DIR/uploads-DATE/
# (a copy of the photos in which unchanged files are hard links to the previous copy, so a day
# costs only its new photos). Copies older than KEEP_DAYS are deleted: the privacy policy promises
# that deleted data leaves the backups within 30 days, so KEEP_DAYS may not exceed 30.
# Restore with deploy/restore.sh. Needs rsync (apt install rsync).
# Messages are in Uzbek: the server's owner reads them.
set -euo pipefail

DIR="$(realpath -m "${BACKUP_DIR:-/var/backups/avgo}")"
KEEP_DAYS="${KEEP_DAYS:-14}"
cd "$(dirname "$0")/.."

if ! [[ "$KEEP_DAYS" =~ ^[0-9]{1,3}$ ]] || ((10#$KEEP_DAYS < 1 || 10#$KEEP_DAYS > 30)); then
  echo "KEEP_DAYS 1 dan 30 gacha bo'lishi kerak: maxfiylik siyosatida ko'pi bilan 30 kun va'da qilingan." >&2
  exit 1
fi
command -v rsync > /dev/null || { echo "rsync o'rnatilmagan: apt install rsync" >&2; exit 1; }

umask 077
mkdir -p "$DIR"
exec 9> "$DIR/.lock"
flock -n 9 || { echo "Boshqa zaxira jarayoni hali ishlayapti." >&2; exit 1; }
rm -rf "$DIR"/*.part

DAY="$(date +%F)"

# Database first: a photo uploaded meanwhile only adds a spare file to the copy.
# Written under a temporary name, so a failed dump never looks like a good one.
docker compose exec -T db pg_dump -U avgo -d avgo | gzip > "$DIR/db-$DAY.sql.gz.part"
mv "$DIR/db-$DAY.sql.gz.part" "$DIR/db-$DAY.sql.gz"

# Photos.
SRC="$(docker volume inspect -f '{{ .Mountpoint }}' avgo_uploads)"
PREV="$(find "$DIR" -maxdepth 1 -type d -name 'uploads-????-??-??' ! -name "uploads-$DAY" | sort | tail -n 1)"
rsync -a --delete ${PREV:+--link-dest="$PREV"} "$SRC"/ "$DIR/uploads-$DAY.part"/
rm -rf "$DIR/uploads-$DAY"
mv "$DIR/uploads-$DAY.part" "$DIR/uploads-$DAY"

# Delete copies older than KEEP_DAYS, judged by the date in their names.
CUTOFF="$(date -d "-$KEEP_DAYS days" +%F)"
for path in "$DIR"/db-????-??-??.sql.gz "$DIR"/uploads-????-??-??; do
  [[ -e "$path" ]] || continue
  day="$(basename "$path")"
  day="${day#db-}"
  day="${day#uploads-}"
  day="${day%.sql.gz}"
  if [[ ! "$day" > "$CUTOFF" ]]; then rm -rf "$path"; fi
done

echo "$(date '+%F %T') zaxira tayyor ($DAY): $DIR da jami $(du -sh "$DIR" | cut -f1), $KEEP_DAYS kun saqlanadi"
