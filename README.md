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

```bash
git clone git@github.com:maximusnikulin/babylon.git
cd babylon
docker compose up -d
```

При первом запуске контейнер автоматически:
1. Сгенерирует Reality-ключи и UUID
2. Создаст конфиг Xray из шаблона
3. Скачает geo-базы (geoip.dat, geosite.dat)

## Управление пользователями

```bash
# Добавить пользователя (выведет VLESS-ссылку для подключения)
docker exec xray /app/scripts/add-user.sh username

# Удалить пользователя
docker exec xray /app/scripts/remove-user.sh username
```

## Полезные команды

```bash
# Посмотреть ключи
docker exec xray cat /data/.env

# Посмотреть конфиг
docker exec xray cat /etc/xray/config.json

# Обновить geo-базы вручную
docker exec xray /app/scripts/update-geo.sh

# Пересобрать и перезапустить
docker compose up -d --build
```

## Структура контейнера

```
/app/scripts/          — скрипты и шаблон конфига
/data/.env             — ключи (volume, персистентно)
/data/config.json       — генерируется при старте
/usr/local/share/xray/ — geo-базы
/var/log/xray/         — логи
```

## Требования

- Docker + Docker Compose
