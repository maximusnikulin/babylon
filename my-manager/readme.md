# my-manager

NestJS-сервис для управления пользователями VPN-подписок.

## Функциональность

- **Telegram бот** — `/start` создаёт аккаунт в Remnawave с 7-дневным пробным периодом
  - `/me` — страница подписки, дата окончания, кнопка оплаты (если осталось ≤ 1 дня)
  - `/pay_debug` — кнопка оплаты без проверки срока (для тестирования)
- **Оплата через YooKassa** — `GET /api/pay?userId=<rmnwId>` → редирект на YooKassa → webhook продлевает подписку на 30 дней
- **Cron-уведомления** — каждый день в 10:00 UTC напоминание пользователям с истекающей подпиской
- **REST API** `PUT /api/passwords/:token` — (пере)генерировать пароль (защищён `ADMIN_API_KEY`)

## Запуск

```bash
cp .env.sample .env
# заполнить .env
docker compose up -d
```

## Переменные окружения

| Переменная | Описание |
|---|---|
| `SESSION_SECRET` | HMAC-секрет для сессий (`openssl rand -hex 32`) |
| `ADMIN_API_KEY` | API-ключ для REST эндпоинтов |
| `PANEL_URL` | URL Remnawave backend |
| `PANEL_API_TOKEN` | Bearer токен Remnawave API |
| `SUB_PANEL_URL` | Базовый URL страницы подписки |
| `TELEGRAM_BOT_TOKEN` | Токен Telegram бота |
| `ADMIN_TELEGRAM_ID` | Telegram ID администратора для уведомлений об ошибках |
| `YOOKASSA_SHOP_ID` | ID магазина YooKassa |
| `YOOKASSA_SECRET_KEY` | Секретный ключ YooKassa |
| `SUBSCRIPTION_PRICE` | Цена подписки в рублях (по умолчанию `199.00`) |
| `BOT_RETURN_URL` | URL возврата после оплаты (например `https://t.me/<botname>`) |
| `PAY_BASE_URL` | Базовый URL сервиса (например `https://example.com`) |
| `POSTGRES_USER/PASSWORD/DB` | Параметры БД |

## Локальная разработка (ngrok)

YooKassa требует HTTPS для webhook:

```bash
brew install ngrok
ngrok http 3000
# → PAY_BASE_URL=https://abc123.ngrok-free.app
# → webhook в YooKassa: https://abc123.ngrok-free.app/api/webhook/yookassa
```
