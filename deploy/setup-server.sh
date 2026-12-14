#!/usr/bin/env bash
# Prepares a fresh Ubuntu 24.04 server for AVGO and starts the site. Safe to run again.
#
#   apt install -y git
#   git clone https://github.com/ShamsQamar2016/AVGO.git /opt/avgo
#   sudo bash /opt/avgo/deploy/setup-server.sh
#
# Sets the Tashkent time zone, installs Docker and rsync, turns on automatic security updates
# (with a night-time reboot when one is needed), opens only SSH, HTTP and HTTPS in the firewall,
# adds swap so the website can be built on a small server (2 GB of memory is enough), writes .env with random secrets and
# the answers to its questions, schedules the daily backup and starts the stack.
# Messages are in Uzbek: the server's owner reads them.
set -euo pipefail

cd "$(dirname "$0")/.."
APP_DIR="$(pwd)"

step() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
fail() {
  printf '\033[1;31m%s\033[0m\n' "$*" >&2
  exit 1
}

[[ $EUID -eq 0 ]] || fail "Root huquqi kerak: sudo bash $APP_DIR/deploy/setup-server.sh"
# shellcheck source=/dev/null
. /etc/os-release
if [[ "${ID:-}" != "ubuntu" ]]; then
  echo "Diqqat: skript Ubuntu 24.04 uchun yozilgan, bu esa ${PRETTY_NAME:-boshqa tizim}." >&2
fi

# The answer to a question, or the default when it is left empty or nobody is at the terminal.
ask() {
  local answer=""
  if [[ -t 0 ]]; then read -r -p "$1" answer || true; fi
  printf '%s\n' "${answer:-$2}"
}

# +998XXXXXXXXX for an Uzbek mobile number, nothing otherwise (the API's rule).
normalize_phone() {
  local digits="${1//[^0-9]/}"
  if [[ ${#digits} -eq 12 && "$digits" == 998* ]]; then digits="${digits:3}"; fi
  if [[ ${#digits} -eq 10 && "$digits" == 8* ]]; then digits="${digits:1}"; fi
  if [[ "$digits" =~ ^(20|33|50|55|61|62|65|66|67|69|7[0-9]|88|90|91|93|94|95|97|98|99)[0-9]{7}$ ]]; then
    printf '+998%s\n' "$digits"
  fi
}

# Sets KEY=value in the .env being written, whatever the value holds.
set_env() {
  KEY="$1" VALUE="$2" awk -F= '$1 == ENVIRON["KEY"] && !done { print ENVIRON["KEY"] "=" ENVIRON["VALUE"]; done = 1; next } { print }' .env.new > .env.tmp
  mv .env.tmp .env.new
}
get_env() { awk -v key="$1" 'index($0, key "=") == 1 { print substr($0, length(key) + 2); exit }' .env; }

step "Vaqt mintaqasi: Asia/Tashkent"
timedatectl set-timezone Asia/Tashkent

step "Paketlar"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q ca-certificates cron curl git logrotate openssl rsync ufw unattended-upgrades

step "Avtomatik xavfsizlik yangilanishlari"
cat > /etc/apt/apt.conf.d/20auto-upgrades << 'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
CONF
cat > /etc/apt/apt.conf.d/52avgo-auto-reboot << 'CONF'
// AVGO: when an update needs a reboot, it happens at night, after the 03:30 backup.
// The site starts again by itself.
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:30";
CONF

step "Docker"
if ! command -v docker > /dev/null; then
  curl -fsSL https://get.docker.com | sh
fi
systemctl enable --now docker
docker compose version > /dev/null || fail "«docker compose» ishlamayapti."

step "Firewall: faqat SSH, HTTP va HTTPS"
# The SSH ports in use stay open, so this session is not cut off.
ssh_ports="$( (sshd -T 2> /dev/null || true) | awk '$1 == "port" { print $2 }')"
for port in $(printf '%s\n' 22 "$ssh_ports" | sort -u); do ufw allow "$port/tcp" > /dev/null; done
ufw allow 80/tcp > /dev/null
ufw allow 443/tcp > /dev/null
ufw allow 443/udp > /dev/null
ufw --force enable

step "Swap"
if [[ -n "$(swapon --noheadings)" ]]; then
  echo "Swap bor."
else
  fallocate -l 2G /swapfile 2> /dev/null || dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
  chmod 600 /swapfile
  mkswap /swapfile > /dev/null
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
  echo "2 GB swap qo'shildi."
fi

step "Sozlamalar (.env)"
umask 077
if [[ -f .env ]]; then
  echo ".env bor, o'zgartirilmadi (tahrirlash: nano $APP_DIR/.env)."
else
  # Written as .env.new and renamed at the end: if the questions are cut short, the next run asks again.
  cp .env.example .env.new
  set_env POSTGRES_PASSWORD "$(openssl rand -hex 24)"
  set_env JWT_SECRET "$(openssl rand -hex 32)"
  set_env TELEGRAM_WEBHOOK_SECRET "$(openssl rand -hex 24)"
  echo "Maxfiy kalitlar yaratildi. Savollarga javob bering (bo'sh qoldirsangiz, keyin .env da yozasiz)."

  while :; do
    domain="$(ask "Domen [avgo.uz]: " avgo.uz)"
    domain="${domain,,}"
    [[ "$domain" =~ ^([a-z0-9-]+\.)+[a-z]{2,}$ ]] && break
    echo "Domen noto'g'ri, masalan: avgo.uz"
  done
  set_env DOMAIN "$domain"

  while :; do
    raw="$(ask "Admin telefon raqami (masalan +998 90 123 45 67): " "")"
    admin="$(normalize_phone "$raw")"
    [[ -z "$raw" || -n "$admin" ]] && break
    echo "Raqam noto'g'ri, qaytadan kiriting."
  done
  set_env ADMIN_PHONES "$admin"

  while :; do
    email="$(ask "Aloqa uchun email: " "")"
    [[ -z "$email" || "$email" =~ ^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$ ]] && break
    echo "Email noto'g'ri, qaytadan kiriting."
  done
  set_env SUPPORT_EMAIL "$email"

  while :; do
    raw="$(ask "Aloqa uchun telefon: " "")"
    support_phone="$(normalize_phone "$raw")"
    [[ -z "$raw" || -n "$support_phone" ]] && break
    echo "Raqam noto'g'ri, qaytadan kiriting."
  done
  set_env SUPPORT_PHONE "$support_phone"
  mv .env.new .env
  echo ".env tayyor: $APP_DIR/.env"
fi
DOMAIN="$(get_env DOMAIN)"

step "Zaxira nusxa (har kuni 03:30) va kuzatuv (har 5 daqiqada)"
printf '%s\n' "30 3 * * * root bash $APP_DIR/deploy/backup.sh >> /var/log/avgo-backup.log 2>&1" > /etc/cron.d/avgo-backup
printf '%s\n' "*/5 * * * * root bash $APP_DIR/deploy/monitor.sh >> /var/log/avgo-monitor.log 2>&1" > /etc/cron.d/avgo-monitor
chmod 644 /etc/cron.d/avgo-backup /etc/cron.d/avgo-monitor
cat > /etc/logrotate.d/avgo << 'CONF'
/var/log/avgo-*.log {
	monthly
	rotate 6
	compress
	missingok
	notifempty
}
CONF
echo "Zaxiralar: /var/backups/avgo (jurnal: /var/log/avgo-backup.log)"
echo "Kuzatuv: deploy/monitor.sh; Telegram'ga xabar uchun .env ga MONITOR_PING_URL va BACKUP_PING_URL (docs/ishga-tushirish.md)"

step "Saytni ishga tushirish"
if [[ "$(ask "Hozir ishga tushiraymi? Birinchi marta 5–10 daqiqa oladi. [Y/n]: " y)" =~ ^[Nn] ]]; then
  echo "Keyin: cd $APP_DIR && docker compose up -d --build"
else
  docker compose up -d --build
  healthy=""
  for _ in $(seq 1 60); do
    if docker compose exec -T api node -e "fetch('http://127.0.0.1:4000/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))" 2> /dev/null; then
      healthy=1
      break
    fi
    sleep 2
  done
  if [[ -n "$healthy" ]]; then echo "API ishlayapti."; else echo "API hali javob bermadi, qarang: docker compose logs api"; fi
fi

ip="$( (ip -4 route get 1.1.1.1 2> /dev/null || true) | awk '{ for (i = 1; i < NF; i++) if ($i == "src") print $(i + 1) }')"
cat << MSG

Tayyor. Keyingi qadamlar:
  1. DNS: $DOMAIN va www.$DOMAIN uchun A yozuvi -> ${ip:-server IP manzili}
     HTTPS sertifikati DNS ishlagach o'zi olinadi.
  2. Kalitlar (Claude, Telegram, Eskiz): nano $APP_DIR/.env
     keyin: cd $APP_DIR && docker compose up -d
  3. Tekshirish: https://$DOMAIN va sudo bash $APP_DIR/deploy/monitor.sh
MSG
