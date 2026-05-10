#!/usr/bin/env bash
set -euo pipefail

# Выпуск Let's Encrypt сертификата через acme.sh (DNS-01 challenge)
# Поддерживает: reg.ru, Cloudflare, ручной DNS
# Использование: ./scripts/gen-cert.sh [-f] [-d домен] [-e email] [-p префикс] [--dns regru|cf|manual]

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
CERT_BASE="$PROJECT_DIR/nginx-data/cert"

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
  echo "Выберите DNS-провайдер для подтверждения владения доменом:"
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

mkdir -p "$CERT_BASE"

# --- Установка acme.sh ---
ACME="${HOME}/.acme.sh/acme.sh"
if ! command -v acme.sh &>/dev/null && [ ! -f "$ACME" ]; then
  echo "acme.sh не найден, устанавливаю..."
  curl -fsSL https://get.acme.sh | sh -s email="$EMAIL"
fi
export PATH="${HOME}/.acme.sh:$PATH"
ACME="acme.sh"

FORCE_FLAG=""
[ "$FORCE" = true ] && FORCE_FLAG="--force"

# --- Настройка провайдера и учётных данных ---
case "$DNS_PROVIDER" in
  regru)
    if [ -z "${REGRU_Username:-}" ]; then
      read -rp "Логин reg.ru: " REGRU_Username
      export REGRU_Username
    fi
    if [ -z "${REGRU_Password:-}" ]; then
      read -rsp "Пароль reg.ru: " REGRU_Password; echo
      export REGRU_Password
    fi
    DNS_HOOK="dns_regru"
    ;;

  cf)
    if [ -z "${CF_Token:-}" ] && [ -z "${CF_Key:-}" ]; then
      echo ""
      echo "Авторизация Cloudflare:"
      echo "  a) API Token (рекомендуется) — Zone → DNS → Edit"
      echo "  b) Global API Key + email"
      read -rp "Вариант [a]: " CF_AUTH_CHOICE
      case "${CF_AUTH_CHOICE:-a}" in
        a|token)
          read -rsp "CF API Token: " CF_Token; echo
          export CF_Token
          ;;
        b|key)
          read -rp "CF Email: " CF_Email
          read -rsp "CF Global API Key: " CF_Key; echo
          export CF_Email CF_Key
          ;;
        *) echo "Неверный выбор"; exit 1 ;;
      esac
    fi
    DNS_HOOK="dns_cf"
    ;;

  manual)
    DNS_HOOK="manual"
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
if [ "$DNS_PROVIDER" = "manual" ]; then
  echo "Шаг 1/2: запрашиваю TXT-запись у ACME-сервера..."
  echo ""
  $ACME --issue --dns \
    -d "$DOMAIN" \
    --yes-I-know-dns-manual-mode-enough-go-ahead-please \
    $FORCE_FLAG

  echo ""
  echo "Добавьте TXT-запись выше (_acme-challenge.$DOMAIN) в DNS вашего домена."
  echo "Проверить распространение: nslookup -type=TXT _acme-challenge.$DOMAIN"
  echo ""
  read -rp "Нажмите Enter, когда запись распространится..."

  echo ""
  echo "Шаг 2/2: получаю сертификат..."
  $ACME --renew -d "$DOMAIN" \
    --yes-I-know-dns-manual-mode-enough-go-ahead-please

  $ACME --install-cert -d "$DOMAIN" \
    --key-file "$KEY_FILE" \
    --fullchain-file "$CERT_FILE"
else
  $ACME --issue --dns "$DNS_HOOK" \
    -d "$DOMAIN" \
    --key-file "$KEY_FILE" \
    --fullchain-file "$CERT_FILE" \
    $FORCE_FLAG
fi

echo ""
echo "Сертификат создан:"
echo "  Ключ:        $KEY_FILE"
echo "  Сертификат:  $CERT_FILE"
echo ""
echo "Панель будет доступна по https://$DOMAIN"
