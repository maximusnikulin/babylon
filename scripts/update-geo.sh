#!/bin/bash
set -euo pipefail

GEO_DIR="/usr/local/share/xray"
BASE_URL="https://github.com/Loyalsoldier/v2ray-rules-dat/releases/latest/download"

mkdir -p "$GEO_DIR"

echo "Downloading geoip.dat..."
curl -sL -o "$GEO_DIR/geoip.dat" "$BASE_URL/geoip.dat"

echo "Downloading geosite.dat..."
curl -sL -o "$GEO_DIR/geosite.dat" "$BASE_URL/geosite.dat"

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Geo databases updated successfully"
