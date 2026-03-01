#!/usr/bin/env bash
set -euo pipefail

# Выпуск сертификата через acme.sh (ALPN challenge, порт 8443)
# Использование: ./scripts/gen-cert.sh [-f] [-d домен] [-e email]

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CERT_BASE="$PROJECT_DIR/nginx-data/cert"

FORCE=false
DOMAIN=""
EMAIL=""

while getopts "fd:e:" opt; do
  case $opt in
    f) FORCE=true ;;
    d) DOMAIN="$OPTARG" ;;
    e) EMAIL="$OPTARG" ;;
    *) echo "Usage: $0 [-f] [-d домен] [-e email]"; exit 1 ;;
  esac
done

# Домен
if [ -z "$DOMAIN" ]; then
  read -rp "Домен (например: rmnw.panel.mooo.com): " DOMAIN
fi
if [ -z "$DOMAIN" ]; then
  echo "Ошибка: домен не указан"
  exit 1
fi

# Email
if [ -z "$EMAIL" ]; then
  read -rp "Email для acme.sh: " EMAIL
fi
if [ -z "$EMAIL" ]; then
  echo "Ошибка: email не указан"
  exit 1
fi

mkdir -p "$CERT_BASE"

# Определяем имена файлов: предлагаем префикс если сертификаты уже есть
KEY_FILE="$CERT_BASE/privkey.key"
CERT_FILE="$CERT_BASE/fullchain.pem"

if [ -f "$CERT_BASE/fullchain.pem" ] || [ -f "$CERT_BASE/privkey.key" ]; then
  echo ""
  echo "В $CERT_BASE уже есть сертификаты."
  read -rp "Введите префикс для имён файлов (например: $DOMAIN): " PREFIX
  if [ -n "$PREFIX" ]; then
    KEY_FILE="$CERT_BASE/${PREFIX}.privkey.key"
    CERT_FILE="$CERT_BASE/${PREFIX}.fullchain.pem"
  fi
fi

# Установка acme.sh если не найден
if ! command -v acme.sh &>/dev/null; then
  echo "acme.sh не найден, устанавливаю..."
  curl https://get.acme.sh | sh -s email="$EMAIL"
  export PATH="${HOME}/.acme.sh:$PATH"
fi

echo ""
echo "Выпуск сертификата для домена: $DOMAIN"
echo "Папка: $CERT_BASE"
echo ""

acme.sh --issue --standalone \
  -d "$DOMAIN" \
  --key-file "$KEY_FILE" \
  --fullchain-file "$CERT_FILE" \
  --alpn \
  $( [ "$FORCE" = true ] && echo "--force" ) \
  --tlsport 8443

echo ""
echo "Сертификат создан:"
echo "  Ключ:        $KEY_FILE"
echo "  Сертификат:  $CERT_FILE"
echo ""
echo "Панель будет доступна по https://$DOMAIN:2053"
