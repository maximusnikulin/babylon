#!/usr/bin/env bash
set -euo pipefail

# Генерация самоподписанного сертификата для 3X-UI панели
# Использование: ./scripts/gen-cert.sh [IP]
# Если IP не указан, определяется автоматически

if [ -n "${1:-}" ]; then
  IP="$1"
else
  echo "Определяю внешний IP..."
  IP="$(curl -s4 ifconfig.me)"
  if [ -z "$IP" ]; then
    echo "Не удалось определить IP. Укажите вручную: $0 <IP>"
    exit 1
  fi
  echo "Найден IP: $IP"
fi
CERT_DIR="$(cd "$(dirname "$0")/.." && pwd)/3x-ui/cert"

mkdir -p "$CERT_DIR"

if [ -f "$CERT_DIR/server.crt" ] && [ -f "$CERT_DIR/server.key" ]; then
  echo "Сертификат уже существует в $CERT_DIR"
  echo "Удалите файлы server.crt и server.key если хотите перегенерировать"
  exit 0
fi

echo "Генерация сертификата для IP: $IP"

openssl req -x509 -newkey rsa:2048 -nodes \
  -keyout "$CERT_DIR/server.key" \
  -out "$CERT_DIR/server.crt" \
  -days 3650 \
  -subj "/CN=$IP" \
  -addext "subjectAltName=IP:$IP"

echo ""
echo "Сертификат создан:"
echo "  Ключ:        $CERT_DIR/server.key"
echo "  Сертификат:  $CERT_DIR/server.crt"
echo "  Срок:        10 лет"
echo ""
echo "В панели 3X-UI (Settings → Panel Configuration):"
echo "  Panel Cert File Path:  /root/cert/server.crt"
echo "  Panel Key File Path:   /root/cert/server.key"
echo "  Перезапустить панель после сохранения"
