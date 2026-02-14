Ты помогаешь настроить и поддерживать VPN-сервер на базе 3X-UI (Xray с веб-панелью) в Docker на Ubuntu 24.04 VPS.

## Структура проекта

```
babylon/
├── docker-compose.yml          # 3 сервиса: 3x-ui, nginx, adguardhome
├── 3x-ui/                      # данные панели (db/, cert/) — в .gitignore
├── nginx/
│   └── nginx.conf              # порт 80, страница-заглушка для маскировки
├── adguard/                    # данные AdGuard Home (work/, conf/)
└── scripts/
    ├── preinstall.sh           # отключение systemd-resolved перед установкой
    ├── gen-cert.sh             # генерация самоподписанного сертификата для HTTPS панели
    ├── update-geo.sh           # скачать geoip.dat/geosite.dat (Loyalsoldier)
    └── rerun-and-cron.sh       # настройка cron на хосте (не в контейнере)
```

## 3X-UI

Веб-панель для управления Xray. Заменяет кастомные скрипты для управления конфигурацией и пользователями.

- Образ: `ghcr.io/mhsanaei/3x-ui:latest`
- Веб-панель: порт 2053 (дефолтные креды: admin/admin — сменить при первом входе)
- Xray трафик: порт 443
- Данные: `./3x-ui/db:/etc/x-ui`, `./3x-ui/cert:/root/cert`

### Управление

Всё управление — через веб-панель на `https://<IP>:2053`:
- Добавление/удаление пользователей (inbounds → clients)
- Настройка протоколов (VLESS + Reality и др.)
- Мониторинг трафика и подключений
- Генерация ссылок и QR-кодов для клиентов

## Docker-сервисы (сеть: xray-net)

| Сервис | Образ | Порты | Примечание |
|---|---|---|---|
| 3x-ui | ghcr.io/mhsanaei/3x-ui:latest | 443, 2053 | Xray + веб-панель |
| nginx | nginx:alpine | 80 | Страница-заглушка |
| adguardhome | adguard/adguardhome:latest | 53/tcp, 53/udp, 3000 | DNS-фильтрация |

node-exporter закомментирован в docker-compose.yml.

## Скрипты

- `preinstall.sh` — отключение systemd-resolved перед установкой AdGuard Home
- `gen-cert.sh` — генерация самоподписанного сертификата для HTTPS панели (IP автоопределяется через `curl -s4 ifconfig.me`)
- `update-geo.sh` — скачивает geo-базы Loyalsoldier
- `rerun-and-cron.sh` — настройка cron на хосте

## Важно

- `3x-ui/` в .gitignore — содержит БД панели и сертификаты
- Routing, протоколы и пользователи настраиваются через веб-панель 3X-UI
- Volume: `./3x-ui/db:/etc/x-ui` (БД), `./3x-ui/cert:/root/cert` (сертификаты)
