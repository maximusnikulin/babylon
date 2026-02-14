# Babylon

VPN-сервер на базе Xray (VLESS + Reality) в Docker для Ubuntu 24.04.

## Что внутри

- **Xray** — VLESS + Reality на порту 443, маскировка под microsoft.com
- **Nginx** — страница-заглушка на порту 80 для маскировки сервера
- **AdGuard Home** — DNS-блокировка рекламы (порт 53, веб-панель на 3000)
- **Node Exporter** — метрики хоста для мониторинга (порт 9100)

## Routing

| Правило | Действие |
|---|---|
| Реклама (geosite:category-ads-all) | block |
| Приватные IP (geoip:private) | block |
| Российские сайты (geosite:ru, geoip:ru) | direct (напрямую) |
| BitTorrent | block |
| Остальное | через VPN |

## Быстрый старт


### 1. Клонировать и настроить

```bash
git clone git@github.com:maximusnikulin/babylon.git
cd babylon
cp .env.example .env
```

### 2. Сгенерировать ключи

```bash
# Запустить скрипт для генерации ключей в env файл
./scripts/gen-keys.sh

# Запустить скрипт для генерации config.json по config.template.json
node ./scripts/gen-config.js

### 3. Запустить все сервисы

```bash
## Обновление geo-баз
./scripts/update-geo.sh && docker compose up -d
```

### 4. Настроить cron и автозапуск

```bash
sudo ./scripts/rerun-and-cron.sh
```

## Управление пользователями

```bash
# Добавить пользователя (выведет VLESS-ссылку для подключения)
./scripts/add-user.sh username

# Удалить пользователя
./scripts/remove-user.sh username
```

Автоматически выполняется каждое воскресенье в 03:00 (после настройки cron).

## Требования

- Ubuntu 24.04
- Docker + Docker Compose
- `jq`, `curl` на хосте
