#!/usr/bin/env bash
set -euo pipefail

# Выпуск сертификата через acme.sh (ALPN challenge, порт 8443)
# Использование: ./scripts/gen-cert.sh [домен]

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CERT_DIR="$PROJECT_DIR/nginx-data/cert"

if [ -n "${1:-}" ]; then
  DOMAIN="$1"
else
  read -rp "Введите домен (например: rmnw.panel.mooo.com): " DOMAIN
fi

if [ -z "$DOMAIN" ]; then
  echo "Ошибка: домен не указан"
  exit 1
fi

mkdir -p "$CERT_DIR"

echo "Выпуск сертификата для домена: $DOMAIN"

acme.sh --issue --standalone \
  -d "$DOMAIN" \
  --key-file "$CERT_DIR/privkey.key" \
  --fullchain-file "$CERT_DIR/fullchain.pem" \
  --alpn \
  --tlsport 8443

echo ""
echo "Сертификат создан:"
echo "  Ключ:        $CERT_DIR/privkey.key"
echo "  Сертификат:  $CERT_DIR/fullchain.pem"
echo ""
echo "Панель будет доступна по https://$DOMAIN"
