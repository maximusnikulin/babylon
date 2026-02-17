#!/usr/bin/env bash
set -euo pipefail

# Генерация .env из .env.sample с рандомными секретами
# Использование: ./scripts/gen-env.sh

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="$PROJECT_DIR/.env"
SAMPLE_FILE="$PROJECT_DIR/.env.sample"

if [ -f "$ENV_FILE" ]; then
  echo ".env уже существует. Удалите его если хотите перегенерировать"
  exit 0
fi

if [ ! -f "$SAMPLE_FILE" ]; then
  echo "Файл .env.sample не найден"
  exit 1
fi

echo "Генерация секретов..."

JWT_AUTH=$(openssl rand -hex 64)
JWT_API=$(openssl rand -hex 64)
DB_PASS=$(openssl rand -hex 16)
METRICS_PASS=$(openssl rand -hex 16)

cp "$SAMPLE_FILE" "$ENV_FILE"

sed -i.bak "s|CHANGE_ME_JWT_AUTH|$JWT_AUTH|g" "$ENV_FILE"
sed -i.bak "s|CHANGE_ME_JWT_API|$JWT_API|g" "$ENV_FILE"
sed -i.bak "s|CHANGE_ME_DB_PASSWORD|$DB_PASS|g" "$ENV_FILE"
sed -i.bak "s|CHANGE_ME_METRICS|$METRICS_PASS|g" "$ENV_FILE"
rm -f "$ENV_FILE.bak"

echo ""
echo ".env создан: $ENV_FILE"
echo ""
echo "Не забудьте указать SUB_PUBLIC_DOMAIN в .env (ваш IP или домен)"
