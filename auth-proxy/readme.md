# Auth Proxy для Remnawave Subscription Page

Защита страниц подписки паролём — у каждого пользователя свой пароль по его токену.

## Структура файлов

```
babylon/
├── auth-proxy/
│   ├── src/
│   │   ├── main.ts
│   │   ├── app.module.ts
│   │   ├── auth/auth.service.ts
│   │   ├── passwords/passwords.service.ts
│   │   └── proxy/
│   │       ├── proxy.middleware.ts
│   │       └── login.html.ts
│   ├── manage-passwords.mjs
│   ├── package.json
│   ├── tsconfig.json
│   ├── nest-cli.json
│   └── Dockerfile
└── auth-proxy-data/            ← создастся автоматически
    ├── passwords.json          ← хеши паролей (для proxy)
    └── passwords_plain.json    ← пароли в открытом виде (для тебя)
```

## Запуск

```bash
docker compose build remnawave-auth-proxy
docker compose up -d remnawave-auth-proxy remnawave-nginx
```

## Управление паролями

Скрипт `manage-passwords.mjs` запускается с хоста (нужен Node.js 18+).

```bash
# Установить пароль (или сгенерировать автоматически)
node auth-proxy/manage-passwords.mjs set T7GwHDNk4kGPwe80
node auth-proxy/manage-passwords.mjs set T7GwHDNk4kGPwe80 mypassword123

# Список всех токенов с паролями
node auth-proxy/manage-passwords.mjs list

# Показать пароль конкретного токена
node auth-proxy/manage-passwords.mjs show T7GwHDNk4kGPwe80

# Удалить пароль (открыть доступ)
node auth-proxy/manage-passwords.mjs remove T7GwHDNk4kGPwe80
```

Или запустить внутри контейнера:

```bash
docker compose exec remnawave-auth-proxy node manage-passwords.mjs list
```

## Как работает

```
Пользователь/Приложение → nginx (443) → auth-proxy:8080 → subscription-page:3010
```

### Браузер (сессионная кука)

1. Заходит на `https://sub.domain.com/TOKEN`
2. Auth-proxy проверяет куку `sub_session`
3. Нет куки → редирект на `/TOKEN/login` (форма ввода пароля)
4. После верного пароля → кука (httponly + secure, TTL 24 часа)
5. Последующие запросы идут напрямую на subscription-page

### VPN-приложения (query param `?token=`)

Добавь `?token=ПАРОЛЬ` к URL подписки:

```
https://sub.domain.com/TOKEN?token=ПАРОЛЬ
```

Приложение передаёт пароль в URL, `?token=` вырезается перед проксированием на upstream.

## Переменные окружения

| Переменная         | По умолчанию                               | Описание                        |
|--------------------|--------------------------------------------|---------------------------------|
| `UPSTREAM_URL`     | `http://remnawave-subscription-page:3010`  | Адрес subscription-page         |
| `PASSWORDS_FILE`   | `/data/passwords.json`                     | Файл с хешами паролей           |
| `SESSION_SECRET`   | случайный при старте                       | HMAC-ключ для сессий            |
| `SESSION_TTL_HOURS`| `24`                                       | Срок жизни сессионной куки      |

## Безопасность

- Пароли хранятся как SHA-256 хеши
- Сессионные токены подписаны HMAC-SHA256
- Кука: httponly + secure (только HTTPS)
- `?token=` вырезается из URL перед проксированием
- При рестарте контейнера без `SESSION_SECRET` — все сессии инвалидируются
