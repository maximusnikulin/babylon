#!/usr/bin/env bash
set -euo pipefail

# Создание окружения для remnawave-node
# Использование: ./scripts/gen-node.sh

NODE_DIR="${HOME}/remnawave-node"

echo "Вставьте содержимое docker-compose.yml для ноды."
echo "Когда закончите, введите EOF на новой строке и нажмите Enter:"
echo ""

COMPOSE_CONTENT=""
while IFS= read -r line; do
  [ "$line" = "EOF" ] && break
  COMPOSE_CONTENT="${COMPOSE_CONTENT}${line}"$'\n'
done

if [ -z "$COMPOSE_CONTENT" ]; then
  echo "Ошибка: содержимое не введено"
  exit 1
fi

mkdir -p "$NODE_DIR"

printf '%s' "$COMPOSE_CONTENT" > "$NODE_DIR/docker-compose.yml"

echo ""
echo "Готово: $NODE_DIR/docker-compose.yml"
