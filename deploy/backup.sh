#!/usr/bin/env bash
# Daily backup of the database and the uploaded photos, run on the server.
#
#   sudo bash deploy/backup.sh
#
# deploy/setup-server.sh makes cron run it every night:
#   30 3 * * * root bash /opt/avgo/deploy/backup.sh >> /var/log/avgo-backup.log 2>&1
#
# Each run writes BACKUP_DIR/db-DATE.sql.gz (a compressed SQL dump) and BACKUP_DIR/uploads-DATE/
# (a copy of the photos in which unchanged files are hard links to the previous copy, so a day
# costs only its new photos). Copies older than KEEP_DAYS (BACKUP_KEEP_DAYS in .env, default 14)
# are deleted: the privacy policy promises that deleted data leaves the backups within 30 days,
# so it may not exceed 30. With BACKUP_PING_URL in .env, Healthchecks.io hears about every run
# and alerts by Telegram or e-mail when one fails or none comes.
# Restore with deploy/restore.sh. Needs rsync (apt install rsync).
# Messages are in Uzbek: the server's owner reads them.
set -euo pipefail

DIR="$(realpath -m "${BACKUP_DIR:-/var/backups/avgo}")"
cd "$(dirname "$0")/.."

get_env() { if [[ -f .env ]]; then awk -v key="$1" 'index($0, key "=") == 1 { print substr($0, length(key) + 2); exit }' .env; fi; }
KEEP_DAYS="${KEEP_DAYS:-$(get_env BACKUP_KEEP_DAYS)}"
KEEP_DAYS="${KEEP_DAYS:-14}"
PING_URL="$(get_env BACKUP_PING_URL)"

report() { # $1: "" for done, "/fail" for failed; $2: the text Healthchecks keeps
  [[ -n "$PING_URL" ]] || return 0
  curl -fsS -m 10 --retry 3 -o /dev/null --data-raw "$2" "$PING_URL$1" || echo "Healthchecks'ga xabar yuborilmadi." >&2
}
on_exit() {
  local code=$?
  ((code == 0)) || report /fail "Zaxira xato bilan tugadi (kod $code), jurnal: /var/log/avgo-backup.log"
}
trap on_exit EXIT

if ! [[ "$KEEP_DAYS" =~ ^[0-9]{1,3}$ ]] || ((10#$KEEP_DAYS < 1 || 10#$KEEP_DAYS > 30)); then
  echo "BACKUP_KEEP_DAYS 1 dan 30 gacha bo'lishi kerak: maxfiylik siyosatida ko'pi bilan 30 kun va'da qilingan." >&2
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

summary="$(date '+%F %T') zaxira tayyor ($DAY): $DIR da jami $(du -sh "$DIR" | cut -f1), $KEEP_DAYS kun saqlanadi"
echo "$summary"
report "" "$summary"
