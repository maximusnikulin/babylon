#!/bin/bash
set -euo pipefail
trap 'echo "[ERROR] entrypoint.sh failed at line $LINENO: $BASH_COMMAND" >&2' ERR

ENV_FILE="/data/.env"
CONFIG_FILE="/data/config.json"
GEO_DIR="/usr/local/share/xray"

# --- 1. Generate keys if .env missing or keys empty ---
if [ ! -f "$ENV_FILE" ]; then
    echo "[init] First run, generating keys..."
    /app/scripts/gen-keys.sh
else
    source "$ENV_FILE"
    if [ -z "${REALITY_PRIVATE_KEY:-}" ] || [ -z "${REALITY_SHORT_ID:-}" ] || [ -z "${XRAY_UUID:-}" ]; then
        echo "[init] Keys missing, regenerating..."
        /app/scripts/gen-keys.sh
    fi
fi

# --- 2. Generate config.json if missing ---
if [ ! -f "$CONFIG_FILE" ]; then
    echo "[init] Generating xray config..."
    node /app/scripts/gen-config.js
fi

# --- 4. Download geo databases if missing ---
if [ ! -f "$GEO_DIR/geoip.dat" ] || [ ! -f "$GEO_DIR/geosite.dat" ]; then
    echo "[init] Downloading geo databases..."
    /app/scripts/update-geo.sh
fi

# --- 5. Start xray ---
echo "[init] Starting xray..."
exec xray run -c "$CONFIG_FILE"
