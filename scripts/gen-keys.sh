#!/bin/bash
set -euo pipefail

ENV_FILE="/data/.env"

echo "Generating Reality keys..."
KEYS=$(xray x25519)
PRIVATE_KEY=$(echo "$KEYS" | grep 'Private key:' | awk '{print $3}')
PUBLIC_KEY=$(echo "$KEYS" | grep 'Public key:' | awk '{print $3}')
SHORT_ID=$(openssl rand -hex 4)

echo "Generating UUID..."
UUID=$(xray uuid)

# Update .env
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
echo "Keys written to $ENV_FILE:"
echo "  REALITY_PRIVATE_KEY=$PRIVATE_KEY"
echo "  REALITY_PUBLIC_KEY=$PUBLIC_KEY"
echo "  REALITY_SHORT_ID=$SHORT_ID"
echo "  XRAY_UUID=$UUID"
