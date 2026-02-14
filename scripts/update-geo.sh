#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
DAT_DIR="$PROJECT_DIR/xray/dat"
LOG_FILE="/var/log/xray-geo-update.log"
BASE_URL="https://github.com/Loyalsoldier/v2ray-rules-dat/releases/latest/download"

mkdir -p "$DAT_DIR"

echo "Downloading geoip.dat..."
curl -sL -o "$DAT_DIR/geoip.dat" "$BASE_URL/geoip.dat"

echo "Downloading geosite.dat..."
curl -sL -o "$DAT_DIR/geosite.dat" "$BASE_URL/geosite.dat"

# Restart xray if running
if docker ps --format '{{.Names}}' | grep -q '^xray$'; then
    docker compose -f "$PROJECT_DIR/docker-compose.yml" restart xray
fi

# Log update
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Geo databases updated successfully" | tee -a "$LOG_FILE"
