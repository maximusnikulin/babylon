#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
ENV_FILE="$PROJECT_DIR/.env"
IMAGE="teddysun/xray:latest"

echo "Generating Reality keys..."
KEYS=$(docker run --rm "$IMAGE" xray x25519)
PRIVATE_KEY=$(echo "$KEYS" | grep 'PrivateKey:' | awk '{print $2}')
PUBLIC_KEY=$(echo "$KEYS" | grep 'Password:' | awk '{print $2}')
SHORT_ID=$(openssl rand -hex 4)

echo "Generating UUID..."
UUID=$(docker run --rm "$IMAGE" xray uuid)

# Update .env (compatible with both macOS and Linux sed)
update_env() {
    local key="$1" value="$2"
    local tmp="${ENV_FILE}.tmp"
    awk -v k="$key" -v v="$value" 'BEGIN{FS=OFS="="} $1==k{$2=v}{print}' "$ENV_FILE" > "$tmp" && mv "$tmp" "$ENV_FILE"
}

update_env "REALITY_PRIVATE_KEY" "$PRIVATE_KEY"
update_env "REALITY_PUBLIC_KEY" "$PUBLIC_KEY"
update_env "REALITY_SHORT_ID" "$SHORT_ID"
update_env "XRAY_UUID" "$UUID"

echo ""
echo "Keys written to .env:"
echo "  REALITY_PRIVATE_KEY=$PRIVATE_KEY"
echo "  REALITY_PUBLIC_KEY=$PUBLIC_KEY"
echo "  REALITY_SHORT_ID=$SHORT_ID"
echo "  XRAY_UUID=$UUID"
