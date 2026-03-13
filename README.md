# Babylon

VPN-сервер на базе Remnawave (Xray с веб-панелью) в Docker для Ubuntu 24.04.

## Что внутри

- **Remnawave** — панель управления Xray: VLESS + Reality, управление пользователями, мониторинг
- **Nginx** — HTTPS reverse proxy для панели и страницы подписки на порту 443
- **Remnawave Subscription Page** — страница подписки
- **my-manager** — NestJS-сервис: Telegram бот для самостоятельного получения подписки, управление паролями пользователей

## Быстрый старт

```bash
git clone git@github.com:maximusnikulin/babylon.git
cd babylon

# 1. Сгенерировать .env с рандомными секретами
./scripts/gen-env.sh

# 2. Выпустить SSL-сертификат через acme.sh
./scripts/gen-cert.sh

# 3. Запустить
docker compose up -d
```

## Настройка после запуска

1. Открыть панель: `https://<домен>:443`
2. Войти с дефолтными кредами: `admin` / `admin`
3. **Сменить пароль**
4. Добавить node (Nodes → Management → +):
   - Указать адрес сервера и порт
   - Панель сгенерирует docker-compose конфигурацию ноды
   - Скопировать содержимое и запустить `./scripts/gen-node.sh` — создаст `~/remnawave-node/docker-compose.yml`
   - Запустить ноду: `cd ~/remnawave-node && docker compose up -d`
5. Создать inbound (VLESS + Reality) через панель
6. Добавить пользователей и получить ссылки для подключения

## my-manager

Дополнительный сервис для автоматизации работы с пользователями.

### Функциональность

- **Telegram бот** — пользователь отправляет `/start`, нажимает кнопку → автоматически создаётся аккаунт в Remnawave и отправляется ссылка на подписку с паролем
- **Прокси с авторизацией** — доступ к странице подписки защищён паролем (сессионная кука)
- **REST API** `PUT /api/passwords/:token` — (пере)генерировать пароль для пользователя (защищён `ADMIN_API_KEY`)

Пароль хранится только в виде sha256-хеша, plaintext отдаётся пользователю один раз.

### Запуск

```bash
cd my-manager
cp .env.sample .env
# заполнить .env (SESSION_SECRET, ADMIN_API_KEY, PANEL_URL, PANEL_API_TOKEN, SUB_PANEL_URL, TELEGRAM_BOT_TOKEN, POSTGRES_*)
docker compose up -d
```

## Управление

Всё управление через веб-панель (`https://<домен>:443`):
- Добавление/удаление пользователей и подписок
- Настройка протоколов и routing
- Мониторинг трафика и нод
- Генерация ссылок для клиентов

## Структура

```
babylon/
├── docker-compose.yml
├── .env.sample                  # шаблон переменных окружения
├── nginx-data/
│   ├── nginx.conf               # HTTPS reverse proxy конфиг
│   ├── snippets/
│   │   ├── ssl-common.conf      # общие SSL параметры (протоколы, шифры, stapling)
│   │   └── gzip.conf            # настройки сжатия
│   └── cert/                    # SSL-сертификаты (в .gitignore)
├── scripts/
│   ├── gen-env.sh               # генерация .env с рандомными секретами
│   ├── gen-cert.sh              # выпуск Let's Encrypt сертификата через acme.sh
│   ├── gen-node.sh              # создание ~/remnawave-node/docker-compose.yml для ноды
│   ├── update-geo.sh            # скачать geoip.dat/geosite.dat в geo-data/
│   └── rerun-and-cron.sh        # настройка cron на хосте
└── my-manager/                  # NestJS-сервис управления пользователями
    ├── docker-compose.yml       # my-manager + my-manager-db
    ├── .env.sample
    └── src/
        ├── telegram/            # Telegram бот (telegraf)
        ├── passwords/           # управление паролями
        ├── proxy/               # reverse proxy с авторизацией
        ├── users/               # User entity + миграции
        └── auth/                # HMAC-сессии
```

## SSL-сертификат

Сертификат выпускается через [acme.sh](https://github.com/acmesh-official/acme.sh) с ALPN-challenge на порту 8443:

```bash
./scripts/gen-cert.sh                        # интерактивный режим
./scripts/gen-cert.sh -d example.com         # через флаги
./scripts/gen-cert.sh -p sub                 # с префиксом → sub.fullchain.pem, sub.privkey.key
./scripts/gen-cert.sh -f                     # принудительный перевыпуск
```

| Флаг | Описание | По умолчанию |
|------|----------|--------------|
| `-d` | Домен | интерактивный ввод |
| `-e` | Email для acme.sh | `janise105@atomicmail.io` |
| `-p` | Префикс для имён файлов | интерактивный ввод |
| `-f` | Принудительный перевыпуск | — |

Сертификаты сохраняются в `nginx-data/cert/`. Если `acme.sh` не установлен — установится автоматически.

> Порт 8443 должен быть открыт на время выпуска сертификата.

## Требования

- Docker + Docker Compose
- Домен, указывающий на IP сервера
