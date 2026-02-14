#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

echo "Enabling docker autostart..."
systemctl enable docker

echo "Setting up cron jobs..."

# Build cron entries
CRON_GEO="0 3 * * 0 docker exec xray /app/scripts/update-geo.sh >> /var/log/xray-geo-update.log 2>&1"
CRON_LOG="0 0 * * * > ${PROJECT_DIR}/xray/logs/access.log"

# Get existing crontab (ignore error if empty)
EXISTING_CRON=$(crontab -l 2>/dev/null || true)

# Add jobs only if not already present
{
    echo "$EXISTING_CRON"
    echo "$EXISTING_CRON" | grep -qF "update-geo.sh" || echo "$CRON_GEO"
    echo "$EXISTING_CRON" | grep -qF "access.log"    || echo "$CRON_LOG"
} | grep -v '^$' | sort -u | crontab -

echo "Cron jobs installed:"
crontab -l
echo ""
echo "Done."
