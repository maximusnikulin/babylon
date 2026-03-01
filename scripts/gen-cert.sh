#!/usr/bin/env bash
set -euo pipefail

# Выпуск сертификата через acme.sh (ALPN challenge, порт 8443)
# Использование: ./scripts/gen-cert.sh [-f] [-d домен] [-e email] [-o папка]

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DEFAULT_CERT_DIR="$PROJECT_DIR/nginx-data/cert"

FORCE=false
DOMAIN=""
EMAIL=""
CERT_DIR=""

while getopts "fd:e:o:" opt; do
  case $opt in
    f) FORCE=true ;;
    d) DOMAIN="$OPTARG" ;;
    e) EMAIL="$OPTARG" ;;
    o) CERT_DIR="$OPTARG" ;;
    *) echo "Usage: $0 [-f] [-d домен] [-e email] [-o папка]"; exit 1 ;;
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

# Папка для сертификатов
if [ -z "$CERT_DIR" ]; then
  read -rp "Папка для сертификатов [$DEFAULT_CERT_DIR]: " CERT_DIR
  CERT_DIR="${CERT_DIR:-$DEFAULT_CERT_DIR}"
fi

# Установка acme.sh если не найден
if ! command -v acme.sh &>/dev/null; then
  echo "acme.sh не найден, устанавливаю..."
  curl https://get.acme.sh | sh -s email="$EMAIL"
  export PATH="${HOME}/.acme.sh:$PATH"
fi

mkdir -p "$CERT_DIR"

echo ""
echo "Выпуск сертификата для домена: $DOMAIN"
echo "Папка: $CERT_DIR"
echo ""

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

# Обновляем server_name в nginx.conf
NGINX_CONF="$PROJECT_DIR/nginx-data/nginx.conf"
if [ -f "$NGINX_CONF" ]; then
  if sed --version 2>/dev/null | grep -q GNU; then
    sed -i "s/server_name localhost;/server_name $DOMAIN;/" "$NGINX_CONF"
  else
    sed -i '' "s/server_name localhost;/server_name $DOMAIN;/" "$NGINX_CONF"
  fi
  echo "  nginx.conf:  server_name → $DOMAIN"
fi

echo ""
echo "Панель будет доступна по https://$DOMAIN:2053"
