#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="$PROJECT_DIR/.env"
SAMPLE_FILE="$PROJECT_DIR/.env.sample"

FORCE=false
while getopts "f" opt; do
  case $opt in
    f) FORCE=true ;;
    *) echo "Usage: $0 [-f]"; exit 1 ;;
  esac
done

# Portable sed -i (GNU Linux vs macOS BSD)
sedi() {
  if sed --version 2>/dev/null | grep -q GNU; then
    sed -i "$@"
  else
    sed -i '' "$@"
  fi
}

# Get current value of a key from .env
get_val() {
  grep -E "^$1=" "$ENV_FILE" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '"'
}

# Should we generate this key? Yes if forced or value is empty
needs_gen() {
  [ "$FORCE" = true ] || [ -z "$(get_val "$1")" ]
}

# ── Create or reuse .env ──────────────────────────────────────────────────────

JUST_CREATED=false
if [ ! -f "$ENV_FILE" ]; then
  if [ ! -f "$SAMPLE_FILE" ]; then
    echo "Ошибка: файл .env.sample не найден"
    exit 1
  fi
  cp "$SAMPLE_FILE" "$ENV_FILE"
  JUST_CREATED=true
  echo "Создан .env из .env.sample"
elif [ "$FORCE" = false ]; then
  echo ".env уже существует — обновляю только пустые значения (используйте -f для полной перегенерации)"
fi

echo ""
echo "Генерация секретов..."

# ── 1. POSTGRES_PASSWORD + DATABASE_URL ───────────────────────────────────────

if needs_gen "POSTGRES_PASSWORD"; then
  pw=$(openssl rand -hex 24)
  sedi "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$pw/" "$ENV_FILE"
  sedi "s|^\(DATABASE_URL=\"postgresql://postgres:\)[^@]*\(@.*\)|\1$pw\2|" "$ENV_FILE"
  echo "  POSTGRES_PASSWORD"
fi

# ── 2. JWT secrets ────────────────────────────────────────────────────────────

if needs_gen "JWT_AUTH_SECRET"; then
  secret=$(openssl rand -hex 64)
  sedi "s/^JWT_AUTH_SECRET=.*/JWT_AUTH_SECRET=$secret/" "$ENV_FILE"
  echo "  JWT_AUTH_SECRET"
fi

if needs_gen "JWT_API_TOKENS_SECRET"; then
  secret=$(openssl rand -hex 64)
  sedi "s/^JWT_API_TOKENS_SECRET=.*/JWT_API_TOKENS_SECRET=$secret/" "$ENV_FILE"
  echo "  JWT_API_TOKENS_SECRET"
fi

# ── 3. METRICS_PASS + WEBHOOK_SECRET_HEADER ───────────────────────────────────

if needs_gen "METRICS_PASS"; then
  secret=$(openssl rand -hex 64)
  sedi "s/^METRICS_PASS=.*/METRICS_PASS=$secret/" "$ENV_FILE"
  echo "  METRICS_PASS"
fi

# WEBHOOK_SECRET_HEADER has a non-empty placeholder in sample, so also
# regenerate it whenever the file was just created or -f is used
if [ "$FORCE" = true ] || [ "$JUST_CREATED" = true ]; then
  secret=$(openssl rand -hex 64)
  sedi "s/^WEBHOOK_SECRET_HEADER=.*/WEBHOOK_SECRET_HEADER=$secret/" "$ENV_FILE"
  echo "  WEBHOOK_SECRET_HEADER"
fi

# ── 4. AUTH_PROXY_SECRET ──────────────────────────────────────────────────────

if needs_gen "AUTH_PROXY_SECRET"; then
  secret=$(openssl rand -hex 32)
  sedi "s/^AUTH_PROXY_SECRET=.*/AUTH_PROXY_SECRET=$secret/" "$ENV_FILE"
  echo "  AUTH_PROXY_SECRET"
fi

# ── 5. FRONT_END_DOMAIN + SUB_PUBLIC_DOMAIN ───────────────────────────────────

current_domain=$(get_val "FRONT_END_DOMAIN")
if [ "$FORCE" = true ] || [ -z "$current_domain" ] || [ "$current_domain" = "*" ]; then
  echo ""
  read -rp "Введите FRONT_END_DOMAIN (IP или домен, например: vpn.example.com): " domain
  if [ -n "$domain" ]; then
    sedi "s|^FRONT_END_DOMAIN=.*|FRONT_END_DOMAIN=$domain|" "$ENV_FILE"
    sedi "s|^SUB_PUBLIC_DOMAIN=.*|SUB_PUBLIC_DOMAIN=$domain/api/sub|" "$ENV_FILE"
    echo "  FRONT_END_DOMAIN=$domain"
    echo "  SUB_PUBLIC_DOMAIN=$domain/api/sub"
  else
    echo "  FRONT_END_DOMAIN не изменён (пустой ввод)"
  fi
fi

echo ""
echo ".env готов: $ENV_FILE"
