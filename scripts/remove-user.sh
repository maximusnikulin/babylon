#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
CONFIG="$PROJECT_DIR/xray/config.json"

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

# Check if user exists
USER_EXISTS=$(jq --arg email "$USERNAME" \
    '[.inbounds[0].settings.clients[] | select(.email == $email)] | length' "$CONFIG")

if [ "$USER_EXISTS" -eq 0 ]; then
    echo "Error: user '$USERNAME' not found"
    exit 1
fi

# Remove client from config
jq --arg email "$USERNAME" \
    '.inbounds[0].settings.clients |= map(select(.email != $email))' \
    "$CONFIG" > "${CONFIG}.tmp" && mv "${CONFIG}.tmp" "$CONFIG"

# Restart xray
docker compose -f "$PROJECT_DIR/docker-compose.yml" restart xray

echo "User removed: $USERNAME"
