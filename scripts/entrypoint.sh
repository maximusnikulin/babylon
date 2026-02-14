#!/bin/bash
set -euo pipefail

ENV_FILE="/data/.env"
CONFIG_FILE="/etc/xray/config.json"
GEO_DIR="/usr/local/share/xray"

# --- 1. Initialize .env if missing ---
if [ ! -f "$ENV_FILE" ]; then
    echo "[init] Creating $ENV_FILE from template..."
    cp /app/.env.example "$ENV_FILE"
fi

# --- 2. Generate keys if empty ---
source "$ENV_FILE"

if [ -z "${REALITY_PRIVATE_KEY:-}" ] || [ -z "${REALITY_SHORT_ID:-}" ] || [ -z "${XRAY_UUID:-}" ]; then
    echo "[init] Generating keys..."
    /app/scripts/gen-keys.sh
fi

# --- 3. Generate config.json ---
echo "[init] Generating xray config..."
node /app/scripts/gen-config.js

# --- 4. Download geo databases if missing ---
if [ ! -f "$GEO_DIR/geoip.dat" ] || [ ! -f "$GEO_DIR/geosite.dat" ]; then
    echo "[init] Downloading geo databases..."
    /app/scripts/update-geo.sh
fi

# --- 5. Start xray ---
echo "[init] Starting xray..."
exec xray run -c "$CONFIG_FILE"
