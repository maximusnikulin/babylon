#!/bin/bash
set -euo pipefail
trap 'echo "[ERROR] remove-user.sh failed at line $LINENO: $BASH_COMMAND" >&2' ERR

CONFIG="/data/config.json"

if [ -z "${1:-}" ]; then
    echo "Usage: $0 <username>"
    exit 1
fi

USERNAME="$1"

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

echo "User removed: $USERNAME"

# Restart xray by killing PID 1 (container will restart via restart: always)
echo "Restarting xray..."
kill 1
