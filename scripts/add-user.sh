#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
CONFIG="$PROJECT_DIR/xray/config.json"
ENV_FILE="$PROJECT_DIR/.env"

if [ -z "${1:-}" ]; then
    echo "Usage: $0 <username>"
    exit 1
fi

USERNAME="$1"

# Check dependencies
if ! command -v jq &>/dev/null; then
    echo "Error: jq is required. Install with: apt install jq"
    exit 1
fi

# Load .env
set -a
source "$ENV_FILE"
set +a

# Generate UUID
UUID=$(docker exec xray xray uuid)

# Add client to config
jq --arg uuid "$UUID" --arg email "$USERNAME" \
    '.inbounds[0].settings.clients += [{"id": $uuid, "flow": "xtls-rprx-vision", "email": $email}]' \
    "$CONFIG" > "${CONFIG}.tmp" && mv "${CONFIG}.tmp" "$CONFIG"

# Restart xray
docker compose -f "$PROJECT_DIR/docker-compose.yml" restart xray

# Get server IP
SERVER_IP=$(curl -s4 ifconfig.me)

echo $SERVER_IP
# Build VLESS link
VLESS_LINK="vless://${UUID}@${SERVER_IP}:443?encryption=none&flow=xtls-rprx-vision&security=reality&sni=www.microsoft.com&fp=chrome&pbk=${REALITY_PUBLIC_KEY}&sid=${REALITY_SHORT_ID}&type=tcp#${USERNAME}"

echo ""
echo "User added: $USERNAME"
echo "UUID: $UUID"
echo ""
echo "VLESS link:"
echo "$VLESS_LINK"
