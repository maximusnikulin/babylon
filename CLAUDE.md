Ты помогаешь настроить и поддерживать VPN-сервер на базе Remnawave (Xray с веб-панелью) в Docker на Ubuntu 24.04 VPS.

## Структура проекта

```
babylon/
├── docker-compose.yml          # 6 сервисов: remnawave, db, redis, node, nginx, adguardhome
├── .env.sample                 # шаблон переменных окружения
├── nginx/
│   ├── nginx.conf              # HTTPS reverse proxy для панели + заглушка на 80
│   └── cert/                   # самоподписанный сертификат (в .gitignore)
├── adguard/                    # данные AdGuard Home (work/, conf/)
└── scripts/
    ├── preinstall.sh           # отключение systemd-resolved перед установкой
    ├── gen-env.sh              # генерация .env с рандомными секретами из .env.sample
    ├── gen-cert.sh             # генерация самоподписанного сертификата для HTTPS
    ├── update-geo.sh           # скачать geoip.dat/geosite.dat (Loyalsoldier)
    └── rerun-and-cron.sh       # настройка cron на хосте (не в контейнере)
```

## Remnawave

Панель управления Xray с веб-интерфейсом, мониторингом и управлением пользователями.

### Архитектура

- **remnawave** — backend панели (порт 3000, только 127.0.0.1)
- **remnawave-db** — PostgreSQL 17.6 для хранения данных
- **remnawave-redis** — Valkey 8.1 (Redis) для кеширования
- **remnawave-node** — Xray-core, `network_mode: host`, порт 443, профиль `node` (не запускается по умолчанию)

### Доступ

- Панель: `https://<IP>:2053` (nginx reverse proxy с самоподписанным сертификатом)
- Дефолтные креды: admin/admin (сменить при первом входе)
- Конфигурация: `.env` (генерируется из `.env.sample` через `gen-env.sh`)
- Node конфигурация: `.env.node` (создаётся вручную из данных панели при добавлении ноды)

### Управление

Всё управление — через веб-панель на `https://<IP>:2053`:
- Добавление/удаление пользователей и подписок
- Настройка протоколов (VLESS + Reality и др.)
- Мониторинг трафика, нод и подключений
- Управление нодами (Nodes → Management)

## Docker-сервисы

| Сервис | Образ | Порт | Сеть | Примечание |
|---|---|---|---|---|
| remnawave | remnawave/backend:2 | 127.0.0.1:3000 | app-network | Backend панели |
| remnawave-db | postgres:17.6 | — | app-network | БД |
| remnawave-redis | valkey/valkey:8.1-alpine | — | app-network | Кеш |
| remnawave-node | remnawave/node:latest | 443 | host | Xray-core (профиль `node`) |
| nginx | nginx:alpine | 80, 2053 | app-network | Proxy + заглушка |
| adguardhome | adguard/adguardhome:latest | 53, 3080 | app-network | DNS-фильтрация |

## Скрипты

- `preinstall.sh` — отключение systemd-resolved перед установкой AdGuard Home
- `gen-env.sh` — генерация `.env` с рандомными JWT-секретами и паролем БД
- `gen-cert.sh` — генерация самоподписанного сертификата (IP автоопределяется через `curl -s4 ifconfig.me`)
- `update-geo.sh` — скачивает geo-базы Loyalsoldier
- `rerun-and-cron.sh` — настройка cron на хосте

## Важно

- `.env` и `.env.node` в .gitignore — содержат секреты
- `nginx/cert/` в .gitignore — самоподписанный сертификат
- Панель на 127.0.0.1:3000, доступ через nginx reverse proxy на 2053
- Node в профиле `node`, запускается отдельно: `docker compose --profile node up -d`
- Node использует `network_mode: host` для прямого доступа к порту 443
- `.env.node` создаётся вручную после добавления ноды в панели (содержит `SECRET_KEY` и `NODE_PORT`)
- AdGuard Home веб-панель на порту 3080 (не 3000, чтобы не конфликтовать с remnawave)
