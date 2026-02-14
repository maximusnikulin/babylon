Ты помогаешь настроить и поддерживать VPN-сервер на базе Xray (VLESS + Reality) в Docker на Ubuntu 24.04 VPS.

## Структура проекта

```
babylon/
├── docker-compose.yml          # 4 сервиса: xray, nginx, adguardhome, node-exporter
├── .env                        # секреты: UUID, Reality ключи, домен
├── xray/
│   ├── config.json             # VLESS + Reality конфиг (порт 443)
│   └── logs/                   # access.log, error.log
├── nginx/
│   └── nginx.conf              # порт 80, страница-заглушка для маскировки
├── adguard/                    # данные AdGuard Home (work/, conf/)
└── scripts/
    ├── add-user.sh             # добавить клиента, выводит VLESS-ссылку
    ├── remove-user.sh          # удалить клиента по email
    ├── update-geo.sh           # обновить geoip.dat/geosite.dat
    └── rerun-and-cron.sh       # настройка cron и автозапуска docker
```

## Конфигурация Xray

- Протокол: VLESS + Reality, порт 443
- flow: xtls-rprx-vision
- Маскировка (dest): www.microsoft.com:443
- Ключи Reality и UUID хранятся в `.env`
- Плейсхолдеры `REALITY_PRIVATE_KEY` и `REALITY_SHORT_ID` в config.json — подставлять из .env

## Routing правила (порядок важен)

1. geosite:category-ads-all → block
2. geoip:private → block
3. geosite:ru → direct (российские домены напрямую)
4. geoip:ru → direct (российские IP напрямую)
5. bittorrent → block
6. Остальное → через VPN (freedom, первый outbound)

## Docker-сервисы (сеть: xray-net)

| Сервис | Образ | Порты |
|---|---|---|
| xray | teddysun/xray:latest | 443 |
| nginx | nginx:alpine | 80 |
| adguardhome | adguard/adguardhome:latest | 53/tcp, 53/udp, 3000 |
| node-exporter | prom/node-exporter:latest | 9100 |

## Скрипты

- `add-user.sh <name>` — генерирует UUID, добавляет в config.json через jq, выводит VLESS-ссылку
- `remove-user.sh <name>` — удаляет по email, проверяет существование
- `update-geo.sh` — скачивает geo-базы Loyalsoldier, копирует через docker cp
- `rerun-and-cron.sh` — cron: обновление geo (вс 03:00), ротация логов (ежедневно 00:00), systemctl enable docker

## Важно

- Не коммитить `.env` — содержит приватные ключи
- Скрипты используют относительные пути от своего расположения
- Для работы скриптов нужен `jq` и `curl` на сервере
- Генерация ключей: `docker exec xray xray x25519` (privateKey + publicKey), `openssl rand -hex 4` (shortId)
