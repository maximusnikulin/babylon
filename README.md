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

# 1. Создать внешнюю Docker-сеть (один раз)
docker network create app-network

# 2. Создать .env и заполнить секреты (см. раздел «Переменные окружения»)
cp .env.sample .env

# 3. Выпустить SSL-сертификат через certbot
./scripts/gen-cert.sh

# 4. Запустить
docker compose up -d
```

## Переменные окружения (.env)

После `cp .env.sample .env` нужно вручную заполнить следующие значения.

### Секреты — генерируются случайно

```bash
# POSTGRES_PASSWORD (и обновить в DATABASE_URL)
openssl rand -hex 24

# JWT_AUTH_SECRET
openssl rand -hex 64

# JWT_API_TOKENS_SECRET
openssl rand -hex 64

# METRICS_PASS
openssl rand -hex 64

# WEBHOOK_SECRET_HEADER
openssl rand -hex 64
```

Пример заполнения `.env`:

```env
POSTGRES_PASSWORD=<вывод openssl rand -hex 24>
DATABASE_URL="postgresql://postgres:<тот же пароль>@remnawave-db:5432/postgres"

JWT_AUTH_SECRET=<вывод openssl rand -hex 64>
JWT_API_TOKENS_SECRET=<вывод openssl rand -hex 64>

METRICS_PASS=<вывод openssl rand -hex 64>
WEBHOOK_SECRET_HEADER=<вывод openssl rand -hex 64>
```

### Домен

```env
FRONT_END_DOMAIN=panel.example.com
SUB_PUBLIC_DOMAIN=sub.example.com/api/sub
```

### Опционально

| Переменная                          | Описание                                | По умолчанию |
| ----------------------------------- | --------------------------------------- | ------------ |
| `IS_TELEGRAM_NOTIFICATIONS_ENABLED` | Включить уведомления в Telegram         | `false`      |
| `TELEGRAM_BOT_TOKEN`                | Токен бота для уведомлений панели       | —            |
| `TELEGRAM_NOTIFY_USERS_CHAT_ID`     | Chat ID для уведомлений о пользователях | —            |
| `TELEGRAM_NOTIFY_NODES_CHAT_ID`     | Chat ID для уведомлений о нодах         | —            |
| `TELEGRAM_NOTIFY_CRM_CHAT_ID`       | Chat ID для CRM-уведомлений             | —            |
| `WEBHOOK_ENABLED`                   | Включить исходящие webhook              | `false`      |
| `WEBHOOK_URL`                       | URL для webhook-событий                 | —            |
| `IS_DOCS_ENABLED`                   | Включить Swagger/Scalar документацию    | `false`      |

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

- **Telegram бот** — пользователь отправляет `/start`, нажимает кнопку → автоматически создаётся аккаунт в Remnawave с 7-дневным пробным периодом, отправляется ссылка на подписку с паролем
  - `/me` — показывает ссылку на подписку, дату окончания и кнопку оплаты (только если осталось ≤ 1 дня)
- **Оплата через YooKassa** — `GET /api/pay?userId=<rmnwId>` создаёт платёж и редиректит на страницу оплаты; после успешной оплаты webhook продлевает подписку на 30 дней и уведомляет пользователя
- **Cron-уведомления** — каждый день в 10:00 UTC бот отправляет напоминание пользователям, у которых подписка истекает в течение суток
- **Прокси с авторизацией** — доступ к странице подписки защищён паролем (сессионная кука)
- **REST API** `PUT /api/passwords/:token` — (пере)генерировать пароль для пользователя (защищён `ADMIN_API_KEY`)

Пароль хранится только в виде sha256-хеша, plaintext отдаётся пользователю один раз.

### Переменные окружения

| Переменная                  | Описание                                                      |
| --------------------------- | ------------------------------------------------------------- |
| `SESSION_SECRET`            | HMAC-секрет для сессий                                        |
| `ADMIN_API_KEY`             | API-ключ для REST эндпоинтов                                  |
| `PANEL_URL`                 | URL Remnawave backend                                         |
| `PANEL_API_TOKEN`           | Bearer токен Remnawave API                                    |
| `SUB_PANEL_URL`             | Базовый URL страницы подписки                                 |
| `TELEGRAM_BOT_TOKEN`        | Токен Telegram бота                                           |
| `YOOKASSA_SHOP_ID`          | ID магазина YooKassa                                          |
| `YOOKASSA_SECRET_KEY`       | Секретный ключ YooKassa                                       |
| `SUBSCRIPTION_PRICE`        | Цена подписки в рублях (по умолчанию `199.00`)                |
| `BOT_RETURN_URL`            | URL возврата после оплаты (например `https://t.me/<botname>`) |
| `PAY_BASE_URL`              | Базовый URL сервиса (например `https://example.com`)          |
| `POSTGRES_USER/PASSWORD/DB` | Параметры БД                                                  |

### Переменные окружения (дополнительно)

| Переменная          | Описание                                                                        |
| ------------------- | ------------------------------------------------------------------------------- |
| `ADMIN_TELEGRAM_ID` | Telegram ID администратора для уведомлений об ошибках (узнать у `@userinfobot`) |

### Настройка YooKassa

1. Заполнить `YOOKASSA_SHOP_ID`, `YOOKASSA_SECRET_KEY`, `BOT_RETURN_URL`, `PAY_BASE_URL` в `.env`
2. В личном кабинете YooKassa настроить webhook: `https://<host>/api/webhook/yookassa`

### Разработка локально (ngrok)

YooKassa требует HTTPS для webhook. Для локальной разработки используй [ngrok](https://ngrok.com):

```bash
brew install ngrok
ngrok http 3000
```

Ngrok выдаст URL вида `https://abc123.ngrok-free.app` — используй его в `.env` и в настройках YooKassa:

```env
PAY_BASE_URL=https://abc123.ngrok-free.app
```

Webhook в кабинете YooKassa: `https://abc123.ngrok-free.app/api/webhook/yookassa`

> URL меняется при каждом перезапуске ngrok (бесплатный план). Для постоянного адреса — платный аккаунт.

### Отладка оплаты

Команда `/pay_debug` в боте показывает кнопку оплаты без проверки срока подписки — удобно для тестирования платёжного флоу.

### Запуск

```bash
cd my-manager
cp .env.sample .env
# заполнить .env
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
│   ├── gen-cert.sh              # выпуск Let's Encrypt сертификата через acme.sh
│   ├── gen-node.sh              # создание ~/remnawave-node/docker-compose.yml для ноды
│   ├── update-geo.sh            # скачать geoip.dat/geosite.dat в geo-data/
│   └── rerun-and-cron.sh        # настройка cron на хосте
└── my-manager/                  # NestJS-сервис управления пользователями
    ├── docker-compose.yml       # my-manager + my-manager-db
    ├── .env.sample
    └── src/
        ├── telegram/            # Telegram бот (telegraf)
        ├── payment/             # YooKassa интеграция + PaymentController
        ├── passwords/           # управление паролями
        ├── proxy/               # reverse proxy с авторизацией
        ├── users/               # User entity, UserService, миграции
        └── auth/                # HMAC-сессии
```

## SSL-сертификат

Сертификат выпускается через [certbot](https://certbot.eff.org) с **DNS-01 challenge** — работает для любых зон, включая `.ru`, без открытых портов.

```bash
./scripts/gen-cert.sh                              # интерактивный режим
./scripts/gen-cert.sh -d vpn.example.ru            # через флаги
./scripts/gen-cert.sh -d vpn.example.ru --dns cf   # с указанием DNS-провайдера
./scripts/gen-cert.sh -p sub                       # с префиксом → sub.fullchain.pem, sub.privkey.key
./scripts/gen-cert.sh -f                           # принудительный перевыпуск
```

| Флаг    | Описание                              | По умолчанию      |
|---------|---------------------------------------|-------------------|
| `-d`    | Домен                                 | интерактивный ввод |
| `-e`    | Email для Let's Encrypt               | интерактивный ввод |
| `-p`    | Префикс для имён файлов               | интерактивный ввод |
| `-f`    | Принудительный перевыпуск             | —                 |
| `--dns` | DNS-провайдер: `regru`, `cf`, `manual` | интерактивный выбор |

### DNS-провайдеры

| Провайдер | Описание | Переменные окружения |
|-----------|----------|----------------------|
| `regru`   | reg.ru API — автоматически добавляет TXT-запись | `REGRU_Username`, `REGRU_Password` |
| `cf`      | Cloudflare API — автоматически добавляет TXT-запись | `CF_Token` (API Token) или `CF_Email` + `CF_Key` |
| `manual`  | Ручной режим — скрипт покажет TXT-запись, дождётся подтверждения | — |

Сертификаты сохраняются в `nginx-data/cert/`. Если `certbot` не установлен — установится автоматически через `pip3`. Credentials файлы DNS-провайдеров хранятся в `~/.secrets/certbot/` и создаются при первом запуске.

## Требования

- Docker + Docker Compose
- Домен, указывающий на IP сервера
