#!/bin/bash
set -euo pipefail
trap 'echo "[ERROR] gen-keys.sh failed at line $LINENO: $BASH_COMMAND" >&2' ERR

ENV_FILE="/data/.env"

echo "Generating Reality keys..."
KEYS=$(xray x25519)
echo "$KEYS"

PRIVATE_KEY=$(echo "$KEYS" | grep 'PrivateKey:' | awk '{print $2}')
PUBLIC_KEY=$(echo "$KEYS" | grep 'Password:' | awk '{print $2}')
SHORT_ID=$(openssl rand -hex 4)

echo "Generating UUID..."
UUID=$(xray uuid)

# Write .env
cat > "$ENV_FILE" <<EOF
XRAY_UUID=$UUID
REALITY_PRIVATE_KEY=$PRIVATE_KEY
REALITY_PUBLIC_KEY=$PUBLIC_KEY
REALITY_SHORT_ID=$SHORT_ID
EOF

echo ""
echo "Keys written to $ENV_FILE:"
echo "  REALITY_PRIVATE_KEY=$PRIVATE_KEY"
echo "  REALITY_PUBLIC_KEY=$PUBLIC_KEY"
echo "  REALITY_SHORT_ID=$SHORT_ID"
echo "  XRAY_UUID=$UUID"
