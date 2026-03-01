#!/usr/bin/env bash
set -euo pipefail

# Выпуск сертификата через acme.sh (ALPN challenge, порт 8443)
# Использование: ./scripts/gen-cert.sh [-f] [-d домен] [-e email] [-p префикс]

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CERT_BASE="$PROJECT_DIR/nginx-data/cert"

FORCE=false
DOMAIN=""
EMAIL=""
PREFIX=""

while [[ $# -gt 0 ]]; do
  case $1 in
    -f)           FORCE=true;       shift ;;
    -d)           DOMAIN="$2";      shift 2 ;;
    -e)           EMAIL="$2";       shift 2 ;;
    -p)           PREFIX="$2";      shift 2 ;;
    *) echo "Usage: $0 [-f] [-d домен] [-e email] [-p префикс]"; exit 1 ;;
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
  read -rp "Email для acme.sh [janise105@atomicmail.io]: " EMAIL
  EMAIL="${EMAIL:-janise105@atomicmail.io}"
fi

# Префикс
if [ -z "$PREFIX" ]; then
  read -rp "Префикс для файлов сертификата (Enter — без префикса): " PREFIX
fi

# Имена файлов
if [ -n "$PREFIX" ]; then
  KEY_FILE="$CERT_BASE/${PREFIX}.privkey.key"
  CERT_FILE="$CERT_BASE/${PREFIX}.fullchain.pem"
else
  KEY_FILE="$CERT_BASE/privkey.key"
  CERT_FILE="$CERT_BASE/fullchain.pem"
fi

mkdir -p "$CERT_BASE"

# Установка acme.sh если не найден
if ! command -v acme.sh &>/dev/null; then
  echo "acme.sh не найден, устанавливаю..."
  curl https://get.acme.sh | sh -s email="$EMAIL"
  export PATH="${HOME}/.acme.sh:$PATH"
fi

echo ""
echo "Выпуск сертификата для домена: $DOMAIN"
echo "Файлы: $KEY_FILE, $CERT_FILE"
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
