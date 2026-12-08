#!/usr/bin/env bash
# Checks the site and the disk and reports to Healthchecks.io (free), which alerts by Telegram or
# e-mail. Cron runs it every 5 minutes (deploy/setup-server.sh sets that up):
#
#   */5 * * * * root bash /opt/avgo/deploy/monitor.sh >> /var/log/avgo-monitor.log 2>&1
#
# All well: a ping to MONITOR_PING_URL (.env). A problem: a failure ping with the reason. No ping at
# all (server off, no internet): Healthchecks raises the alarm by itself once the grace time passes.
# Without MONITOR_PING_URL the cron run does nothing; by hand it still checks and prints the result:
#
#   sudo bash deploy/monitor.sh
#
# Messages are in Uzbek: the server's owner reads them.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

DISK_LIMIT=90 # percent used

get_env() { if [[ -f .env ]]; then awk -v key="$1" 'index($0, key "=") == 1 { print substr($0, length(key) + 2); exit }' .env; fi; }
DOMAIN="$(get_env DOMAIN)"
PING_URL="$(get_env MONITOR_PING_URL)"
by_hand=""
[[ -t 1 ]] && by_hand=1
[[ -n "$PING_URL" || -n "$by_hand" ]] || exit 0

report() { # $1: "" for all well, "/fail" for a problem; $2: the text Healthchecks keeps
  [[ -n "$PING_URL" ]] || return 0
  curl -fsS -m 10 --retry 3 -o /dev/null --data-raw "$2" "$PING_URL$1" ||
    echo "$(date '+%F %T') Healthchecks'ga xabar yuborilmadi"
}

problems=()
if [[ -z "$DOMAIN" ]]; then
  problems+=(".env faylida DOMAIN yo'q")
else
  # The API and its database, reached the way visitors reach them: DNS, certificate, Caddy.
  if ! out="$(curl -fsS -m 20 "https://$DOMAIN/health" 2>&1)" || [[ "$out" != *'"ok":true'* ]]; then
    problems+=("API (https://$DOMAIN/health) ishlamayapti: ${out:0:200}")
  fi
  if ! out="$(curl -fsS -m 30 -o /dev/null "https://$DOMAIN/" 2>&1)"; then
    problems+=("Sayt (https://$DOMAIN/) ochilmayapti: ${out:0:200}")
  fi
fi
# The disk that holds the database, the photos and the backups.
used="$(df -P / /var/lib/docker /var/backups 2> /dev/null | awk 'NR > 1 { sub("%", "", $5); if ($5 + 0 > max) max = $5 + 0 } END { print max + 0 }')"
if ((used >= DISK_LIMIT)); then
  problems+=("Disk ${used}% to'lgan: joy bo'shatish kerak (README, «Disk to'lsa»)")
fi

if ((${#problems[@]})); then
  text="$(printf '%s\n' "${problems[@]}")"
  echo "$(date '+%F %T') $text"
  report /fail "$text"
  exit 1
fi
if [[ -n "$by_hand" ]]; then
  echo "Hammasi joyida: sayt va API javob beryapti, disk ${used}% band."
  [[ -n "$PING_URL" ]] || echo "Telegram'ga xabar uchun .env ga MONITOR_PING_URL yozing (docs/ishga-tushirish.md)."
fi
report "" "disk ${used}%"
