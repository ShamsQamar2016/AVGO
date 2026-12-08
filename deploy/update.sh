#!/usr/bin/env bash
# Updates the server to the latest code on GitHub: pulls, rebuilds and restarts what changed,
# then removes the old images so the disk does not fill up. Database migrations run when the
# API starts.
#
#   sudo bash /opt/avgo/deploy/update.sh
set -euo pipefail
cd "$(dirname "$0")/.."

before="$(git rev-parse --short HEAD)"
git pull --ff-only
docker compose up -d --build
docker image prune -f > /dev/null
docker builder prune -f --filter until=168h > /dev/null
echo "Yangilandi: $before -> $(git log -1 --format='%h %s')"
