#!/usr/bin/env bash
set -euo pipefail

# Выпуск сертификата через acme.sh (ALPN challenge, порт 8443)
# Использование: ./scripts/gen-cert.sh [-f]

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CERT_DIR="$PROJECT_DIR/nginx-data/cert"

FORCE=false
while getopts "f" opt; do
  case $opt in
    f) FORCE=true ;;
    *) echo "Usage: $0 [-f]"; exit 1 ;;
  esac
done

# Домен
read -rp "Введите домен (например: rmnw.panel.mooo.com): " DOMAIN

if [ -z "$DOMAIN" ]; then
  echo "Ошибка: домен не указан"
  exit 1
fi

# Email
read -rp "Введите email для acme.sh: " EMAIL

if [ -z "$EMAIL" ]; then
  echo "Ошибка: email не указан"
  exit 1
fi

# Установка acme.sh если не найден
if ! command -v acme.sh &>/dev/null; then
  echo "acme.sh не найден, устанавливаю..."
  curl https://get.acme.sh | sh -s email="$EMAIL"
  # Добавляем в PATH текущего сеанса (bashrc обновится для новых сессий)
  export PATH="${HOME}/.acme.sh:$PATH"
fi

mkdir -p "$CERT_DIR"

echo "Выпуск сертификата для домена: $DOMAIN"

acme.sh --issue --standalone \
  -d "$DOMAIN" \
  --key-file "$CERT_DIR/privkey.key" \
  --fullchain-file "$CERT_DIR/fullchain.pem" \
  --alpn \
  $( [ "$FORCE" = true ] && echo "--force" ) \
  --tlsport 8443

echo ""
echo "Сертификат создан:"
echo "  Ключ:        $CERT_DIR/privkey.key"
echo "  Сертификат:  $CERT_DIR/fullchain.pem"
echo ""
echo "Панель будет доступна по https://$DOMAIN"
