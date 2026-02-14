# Babylon

VPN-сервер на базе Xray (VLESS + Reality) в Docker для Ubuntu 24.04.

## Что внутри

- **Xray** — VLESS + Reality на порту 443, маскировка под microsoft.com
- **Nginx** — страница-заглушка на порту 80 для маскировки сервера
- **AdGuard Home** — DNS-блокировка рекламы (порт 53, веб-панель на 3000)

## Routing

| Правило | Действие |
|---|---|
| Реклама (geosite:category-ads-all) | block |
| Приватные IP (geoip:private) | block |
| Российские IP (geoip:ru) | direct (напрямую) |
| BitTorrent | block |
| Остальное | через VPN |

## Быстрый старт

### 1. Клонировать и настроить

```bash
git clone git@github.com:maximusnikulin/babylon.git
cd babylon
cp .env.example .env
```

### 2. Сгенерировать ключи и конфиг

```bash
# Генерация Reality-ключей и UUID в .env
./scripts/gen-keys.sh

# Генерация xray/config.json из шаблона
node ./scripts/gen-config.js
```

### 3. Скачать geo-базы и запустить

```bash
./scripts/update-geo.sh
docker compose up -d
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

## Скрипты

| Скрипт | Описание |
|---|---|
| `gen-keys.sh` | Генерирует Reality-ключи и UUID, записывает в `.env` |
| `gen-config.js` | Создаёт `xray/config.json` из `config.template.json` и `.env` |
| `add-user.sh <name>` | Добавляет клиента в конфиг, выводит VLESS-ссылку |
| `remove-user.sh <name>` | Удаляет клиента по email |
| `update-geo.sh` | Скачивает geo-базы Loyalsoldier в `xray/dat/` |
| `rerun-and-cron.sh` | Настраивает cron (geo-обновление, ротация логов) и автозапуск Docker |

## Требования

- Ubuntu 24.04
- Docker + Docker Compose
- Node.js (для `gen-config.js`)
- `jq`, `curl`, `openssl` на хосте
