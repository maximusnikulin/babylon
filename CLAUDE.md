Ты помогаешь настроить и поддерживать VPN-сервер на базе Remnawave (Xray с веб-панелью) в Docker на Ubuntu 24.04 VPS.

## Структура проекта

```
babylon/
├── docker-compose.yml          # 5 сервисов: remnawave, db, redis, nginx, subscription-page
├── .env.sample                 # шаблон переменных окружения
├── nginx-data/
│   ├── nginx.conf              # HTTPS reverse proxy для панели и страницы подписки
│   ├── snippets/
│   │   ├── ssl-common.conf     # общие SSL параметры (протоколы, шифры, stapling)
│   │   └── gzip.conf           # настройки сжатия
│   └── cert/                   # SSL-сертификаты (в .gitignore)
│       ├── fullchain.pem       # сертификат панели
│       ├── privkey.key         # ключ панели
│       ├── sub.fullchain.pem   # сертификат страницы подписки
│       └── sub.privkey.key     # ключ страницы подписки
└── scripts/
    ├── gen-env.sh              # генерация .env с рандомными секретами из .env.sample
    ├── gen-cert.sh             # выпуск Let's Encrypt сертификата через acme.sh
    ├── gen-node.sh             # создание ~/remnawave-node/docker-compose.yml для ноды
    ├── update-geo.sh           # скачать geoip.dat/geosite.dat (Loyalsoldier) в geo-data/
    └── rerun-and-cron.sh       # настройка cron на хосте (не в контейнере)
```

## Remnawave

Панель управления Xray с веб-интерфейсом, мониторингом и управлением пользователями.

### Архитектура

- **remnawave** — backend панели (порт 3000/3001)
- **remnawave-db** — PostgreSQL 17.6 для хранения данных
- **remnawave-redis** — Valkey 8.1 (Redis) для кеширования
- **remnawave-nginx** — nginx:1.28, reverse proxy на порту 2053
- **remnawave-subscription-page** — страница подписки (порт 3010, только 127.0.0.1)
- **remnawave-node** — Xray-core, живёт отдельно в `~/remnawave-node/`, запускается через `gen-node.sh`

### Доступ

- Панель: `https://<домен>:2053` (nginx reverse proxy с Let's Encrypt сертификатом)
- Страница подписки: `https://<sub-домен>:2053/sub/<uuid>`
- Дефолтные креды: admin/admin (сменить при первом входе)
- Конфигурация: `.env` (генерируется из `.env.sample` через `gen-env.sh`)

### Управление

Всё управление — через веб-панель на `https://<домен>:2053`:
- Добавление/удаление пользователей и подписок
- Настройка протоколов (VLESS + Reality и др.)
- Мониторинг трафика, нод и подключений
- Управление нодами (Nodes → Management)

## Docker-сервисы

| Сервис                       | Образ                               | Порт              | Сеть        | Примечание                    |
| ---------------------------- | ----------------------------------- | ----------------- | ----------- | ----------------------------- |
| remnawave                    | remnawave/backend:2                 | 3000, 3001        | app-network | Backend панели                |
| remnawave-db                 | postgres:17.6                       | —                 | app-network | БД                            |
| remnawave-redis              | valkey/valkey:8.1-alpine            | —                 | app-network | Кеш                           |
| remnawave-nginx              | nginx:1.28                          | 2053              | app-network | Proxy панели и подписок       |
| remnawave-subscription-page  | remnawave/subscription-page:latest  | 127.0.0.1:3010    | app-network | Страница подписки             |

## Скрипты

- `gen-env.sh` — генерация `.env` с рандомными JWT-секретами и паролем БД. Флаг `-f` для перегенерации всех значений
- `gen-cert.sh` — выпуск Let's Encrypt сертификата через acme.sh (ALPN, порт 8443). Флаги: `-d домен`, `-e email`, `-p префикс`, `-f` принудительный перевыпуск
- `gen-node.sh` — создаёт `~/remnawave-node/docker-compose.yml` из вставленного содержимого
- `update-geo.sh` — скачивает geo-базы Loyalsoldier в `geo-data/`
- `rerun-and-cron.sh` — настройка cron на хосте

## Важно

- `.env`, `.env.sub` в .gitignore — содержат секреты
- `nginx-data/cert/` в .gitignore — SSL-сертификаты
- Нода живёт отдельно в `~/remnawave-node/`, генерируется через `gen-node.sh`
- Страница подписки использует `env_file: .env.sub`
- nginx монтирует сниппеты из `nginx-data/snippets/` — общие SSL и gzip параметры
