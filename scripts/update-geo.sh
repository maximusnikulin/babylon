#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
LOG_FILE="/var/log/xray-geo-update.log"
CONTAINER="xray"
BASE_URL="https://github.com/Loyalsoldier/v2ray-rules-dat/releases/latest/download"
TMPDIR=$(mktemp -d)

trap "rm -rf $TMPDIR" EXIT

echo "Downloading geoip.dat..."
curl -sL -o "$TMPDIR/geoip.dat" "$BASE_URL/geoip.dat"

echo "Downloading geosite.dat..."
curl -sL -o "$TMPDIR/geosite.dat" "$BASE_URL/geosite.dat"

echo "Copying to container..."
docker cp "$TMPDIR/geoip.dat" "$CONTAINER:/usr/local/share/xray/geoip.dat"
docker cp "$TMPDIR/geosite.dat" "$CONTAINER:/usr/local/share/xray/geosite.dat"

# Restart xray
docker compose -f "$PROJECT_DIR/docker-compose.yml" restart xray

# Log update
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Geo databases updated successfully" | tee -a "$LOG_FILE"
