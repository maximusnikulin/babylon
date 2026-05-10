#!/usr/bin/env bash
set -euo pipefail

# Выпуск Let's Encrypt сертификата через certbot (DNS-01 challenge)
# Поддерживает: reg.ru, Cloudflare, ручной DNS
# Использование: ./scripts/gen-cert.sh [-f] [-d домен] [-e email] [-p префикс] [--dns regru|cf|manual]

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CERT_BASE="$PROJECT_DIR/nginx-data/cert"
CERTBOT_DIR="${HOME}/.certbot"
SECRETS_DIR="${HOME}/.secrets/certbot"

FORCE=false
DOMAIN=""
EMAIL=""
PREFIX=""
DNS_PROVIDER=""

while [[ $# -gt 0 ]]; do
  case $1 in
    -f)      FORCE=true;          shift ;;
    -d)      DOMAIN="$2";         shift 2 ;;
    -e)      EMAIL="$2";          shift 2 ;;
    -p)      PREFIX="$2";         shift 2 ;;
    --dns)   DNS_PROVIDER="$2";   shift 2 ;;
    *)
      echo "Использование: $0 [-f] [-d домен] [-e email] [-p префикс] [--dns regru|cf|manual]"
      exit 1
      ;;
  esac
done

# --- Домен ---
if [ -z "$DOMAIN" ]; then
  read -rp "Домен (например: vpn.example.ru): " DOMAIN
fi
[ -z "$DOMAIN" ] && { echo "Ошибка: домен не указан"; exit 1; }

# --- Email ---
if [ -z "$EMAIL" ]; then
  read -rp "Email для Let's Encrypt: " EMAIL
fi
[ -z "$EMAIL" ] && { echo "Ошибка: email не указан"; exit 1; }

# --- DNS-провайдер ---
if [ -z "$DNS_PROVIDER" ]; then
  echo ""
  echo "Выберите DNS-провайдер:"
  echo "  1) regru   — reg.ru (API)"
  echo "  2) cf      — Cloudflare (API)"
  echo "  3) manual  — ручное добавление TXT-записи"
  read -rp "Провайдер [1]: " DNS_CHOICE
  case "${DNS_CHOICE:-1}" in
    1|regru)  DNS_PROVIDER="regru" ;;
    2|cf)     DNS_PROVIDER="cf" ;;
    3|manual) DNS_PROVIDER="manual" ;;
    *) echo "Неверный выбор"; exit 1 ;;
  esac
fi

# --- Имена файлов ---
if [ -n "$PREFIX" ]; then
  KEY_FILE="$CERT_BASE/${PREFIX}.privkey.key"
  CERT_FILE="$CERT_BASE/${PREFIX}.fullchain.pem"
else
  KEY_FILE="$CERT_BASE/privkey.key"
  CERT_FILE="$CERT_BASE/fullchain.pem"
fi

mkdir -p "$CERT_BASE" "$CERTBOT_DIR"/{config,work,logs} "$SECRETS_DIR"
chmod 700 "$SECRETS_DIR"

# --- Установка certbot ---
if ! command -v certbot &>/dev/null; then
  echo "certbot не найден, устанавливаю..."
  pip3 install --quiet --user certbot
  export PATH="${HOME}/.local/bin:$PATH"
fi

CERTBOT_COMMON=(
  --config-dir "$CERTBOT_DIR/config"
  --work-dir   "$CERTBOT_DIR/work"
  --logs-dir   "$CERTBOT_DIR/logs"
)

FORCE_FLAG=""
[ "$FORCE" = true ] && FORCE_FLAG="--force-renewal"

# --- Настройка провайдера и учётных данных ---
case "$DNS_PROVIDER" in
  regru)
    if ! pip3 show certbot-dns-regru &>/dev/null; then
      echo "Устанавливаю certbot-dns-regru..."
      pip3 install --quiet --user certbot-dns-regru
    fi
    CREDS_FILE="$SECRETS_DIR/regru.ini"
    if [ ! -f "$CREDS_FILE" ]; then
      read -rp  "Логин reg.ru: "  REGRU_USERNAME
      read -rsp "Пароль reg.ru: " REGRU_PASSWORD; echo
      printf 'dns_regru_username = %s\ndns_regru_password = %s\n' \
        "$REGRU_USERNAME" "$REGRU_PASSWORD" > "$CREDS_FILE"
      chmod 600 "$CREDS_FILE"
    fi
    DNS_ARGS=(--authenticator dns-regru --dns-regru-credentials "$CREDS_FILE")
    ;;

  cf)
    if ! pip3 show certbot-dns-cloudflare &>/dev/null; then
      echo "Устанавливаю certbot-dns-cloudflare..."
      pip3 install --quiet --user certbot-dns-cloudflare
    fi
    CREDS_FILE="$SECRETS_DIR/cloudflare.ini"
    if [ ! -f "$CREDS_FILE" ]; then
      echo ""
      echo "Авторизация Cloudflare:"
      echo "  a) API Token (рекомендуется) — Zone → DNS → Edit"
      echo "  b) Global API Key + email"
      read -rp "Вариант [a]: " CF_AUTH_CHOICE
      case "${CF_AUTH_CHOICE:-a}" in
        a|token)
          read -rsp "CF API Token: " CF_TOKEN; echo
          printf 'dns_cloudflare_api_token = %s\n' "$CF_TOKEN" > "$CREDS_FILE"
          ;;
        b|key)
          read -rp  "CF Email: "          CF_EMAIL
          read -rsp "CF Global API Key: " CF_KEY; echo
          printf 'dns_cloudflare_email = %s\ndns_cloudflare_api_key = %s\n' \
            "$CF_EMAIL" "$CF_KEY" > "$CREDS_FILE"
          ;;
        *) echo "Неверный выбор"; exit 1 ;;
      esac
      chmod 600 "$CREDS_FILE"
    fi
    DNS_ARGS=(--dns-cloudflare --dns-cloudflare-credentials "$CREDS_FILE")
    ;;

  manual)
    DNS_ARGS=(--manual --preferred-challenges dns)
    ;;

  *)
    echo "Неизвестный провайдер: $DNS_PROVIDER"
    echo "Доступны: regru, cf, manual"
    exit 1
    ;;
esac

echo ""
echo "Домен:        $DOMAIN"
echo "DNS-метод:    $DNS_PROVIDER"
echo "Ключ:         $KEY_FILE"
echo "Сертификат:   $CERT_FILE"
echo ""

# --- Выпуск сертификата ---
CERTBOT_ISSUE_FLAGS=(
  "${CERTBOT_COMMON[@]}"
  certonly
  --agree-tos
  --non-interactive
  --email "$EMAIL"
  "${DNS_ARGS[@]}"
  -d "$DOMAIN"
)
[ -n "$FORCE_FLAG" ] && CERTBOT_ISSUE_FLAGS+=("$FORCE_FLAG")
[ "$DNS_PROVIDER" = "manual" ] && CERTBOT_ISSUE_FLAGS=(
  "${CERTBOT_COMMON[@]}"
  certonly
  --agree-tos
  --email "$EMAIL"
  "${DNS_ARGS[@]}"
  -d "$DOMAIN"
  $FORCE_FLAG
)

certbot "${CERTBOT_ISSUE_FLAGS[@]}"

# --- Копирование в nginx-data/cert/ ---
LIVE_DIR="$CERTBOT_DIR/config/live/$DOMAIN"
cp "$LIVE_DIR/privkey.pem"   "$KEY_FILE"
cp "$LIVE_DIR/fullchain.pem" "$CERT_FILE"

echo ""
echo "Сертификат создан:"
echo "  Ключ:        $KEY_FILE"
echo "  Сертификат:  $CERT_FILE"
echo ""
echo "Панель будет доступна по https://$DOMAIN"
