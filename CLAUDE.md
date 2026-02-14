Ты помогаешь настроить и поддерживать VPN-сервер на базе Xray (VLESS + Reality) в Docker на Ubuntu 24.04 VPS.

## Структура проекта

```
babylon/
├── docker-compose.yml          # 3 сервиса: xray, nginx, adguardhome
├── Dockerfile                  # собирает xray-образ с nodejs, jq, curl, bash
├── xray/
│   └── logs/                   # access.log, error.log (volume в контейнер)
├── xray-data/                  # persistent volume (/data в контейнере)
│   ├── .env                    # секреты: UUID, Reality ключи (автогенерация)
│   └── config.json             # рабочий конфиг xray (генерируется из шаблона)
├── nginx/
│   └── nginx.conf              # порт 80, страница-заглушка для маскировки
├── adguard/                    # данные AdGuard Home (work/, conf/)
└── scripts/                    # все скрипты работают ВНУТРИ контейнера xray
    ├── entrypoint.sh           # точка входа: инициализация + запуск xray
    ├── gen-keys.sh             # генерация Reality-ключей и UUID → /data/.env
    ├── gen-config.js           # генерация config.json из шаблона + .env
    ├── config.template.json    # шаблон конфига xray с плейсхолдерами
    ├── add-user.sh             # добавить клиента, выводит VLESS-ссылку, рестарт
    ├── remove-user.sh          # удалить клиента по email, рестарт
    ├── update-geo.sh           # скачать geoip.dat/geosite.dat (Loyalsoldier)
    └── rerun-and-cron.sh       # настройка cron на хосте (не в контейнере)
```

## Автоинициализация (entrypoint.sh)

При первом запуске контейнер автоматически:
1. Генерирует Reality-ключи и UUID → `/data/.env` (через `gen-keys.sh`)
2. Генерирует `config.json` из шаблона, подставляя ключи (через `gen-config.js`)
3. Скачивает geo-базы если отсутствуют (через `update-geo.sh`)
4. Запускает xray

При повторных запусках используются существующие данные из `/data`.

## Конфигурация Xray

- Протокол: VLESS + Reality, порт 443
- flow: xtls-rprx-vision
- Маскировка (dest): www.microsoft.com:443
- Ключи Reality и UUID хранятся в `xray-data/.env` (генерируются автоматически)
- `config.template.json` содержит плейсхолдеры, `gen-config.js` подставляет реальные значения

## Routing правила (config.template.json)

1. geosite:category-ads-all → block
2. geoip:private → block
3. geoip:ru → direct (российские IP напрямую)
4. bittorrent → block
5. Остальное → через VPN (freedom/direct)

## Docker-сервисы (сеть: xray-net)

| Сервис | Образ | Порты | Примечание |
|---|---|---|---|
| xray | Собирается из Dockerfile | 443 | teddysun/xray + nodejs, jq, curl, bash |
| nginx | nginx:alpine | 80 | Страница-заглушка |
| adguardhome | adguard/adguardhome:latest | 53/tcp, 53/udp, 3000 | DNS-фильтрация |

node-exporter закомментирован в docker-compose.yml.

## Управление пользователями (внутри контейнера)

```bash
# Добавить пользователя:
docker exec xray /app/scripts/add-user.sh <username>

# Удалить пользователя:
docker exec xray /app/scripts/remove-user.sh <username>
```

Скрипты автоматически перезапускают xray через `kill 1` (контейнер рестартует через `restart: always`).

## Скрипты

- `entrypoint.sh` — точка входа контейнера, оркестрирует инициализацию
- `gen-keys.sh` — `xray x25519` (ключи) + `xray uuid` + `openssl rand -hex 4` (shortId)
- `gen-config.js` — Node.js, читает шаблон + .env, сохраняет существующих клиентов
- `add-user.sh <name>` — генерирует UUID, добавляет в config.json через jq, выводит VLESS-ссылку
- `remove-user.sh <name>` — удаляет по email, проверяет существование
- `update-geo.sh` — скачивает geo-базы Loyalsoldier в /usr/local/share/xray
- `rerun-and-cron.sh` — настройка cron на хосте

## Важно

- `xray-data/` в .gitignore — содержит приватные ключи и рабочий конфиг
- Скрипты работают внутри контейнера (пути `/data/`, `/app/scripts/`)
- Для работы скриптов в контейнер установлены: nodejs, jq, curl, openssl, bash
- Volume: `./xray-data:/data` (персистентные данные), `./xray/logs:/var/log/xray` (логи)
