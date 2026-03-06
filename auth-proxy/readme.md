# Auth Proxy для Remnawave Subscription Page

Защита страниц подписки паролем — у каждого пользователя свой пароль по его токену.

## Структура файлов

```
твой-проект/
├── docker-compose.yml          ← добавь сервис из docker-compose.addition.yml
├── .env                        ← добавь AUTH_PROXY_SECRET
├── auth-proxy/
│   ├── Dockerfile
│   ├── main.py
│   └── manage_passwords.py
├── auth-proxy-data/            ← создастся автоматически
│   ├── passwords.json          ← хеши паролей (для proxy)
│   └── passwords_plain.json    ← пароли в открытом виде (для тебя)
└── nginx-data/
    └── nginx.conf              ← замени на новый
```

## Установка

### 1. Скопируй файлы

```bash
# Скопируй папку auth-proxy в корень своего проекта
cp -r auth-proxy /path/to/your/project/
```

### 2. Добавь секрет в .env

```bash
# Сгенерируй секрет
echo "AUTH_PROXY_SECRET=$(openssl rand -hex 32)" >> .env
```

### 3. Добавь сервис в docker-compose.yml

Скопируй содержимое `docker-compose.addition.yml` в блок `services:` твоего `docker-compose.yml`.

### 4. Замени nginx.conf

```bash
cp auth-proxy/nginx.conf nginx-data/nginx.conf
```

### 5. Запусти

```bash
docker compose build remnawave-auth-proxy
docker compose up -d remnawave-auth-proxy remnawave-nginx
```

---

## Управление паролями

Скрипт `manage_passwords.py` запускается с хоста (нужен Python 3.10+).

### Установить пароль для пользователя

```bash
# Автоматически сгенерировать пароль
python auth-proxy/manage_passwords.py set T7GwHDNk4kGPwe80

# Задать свой пароль
python auth-proxy/manage_passwords.py set T7GwHDNk4kGPwe80 mypassword123
```

### Посмотреть все пароли

```bash
python auth-proxy/manage_passwords.py list
```

Вывод:

```
  ТОКЕН                               ПАРОЛЬ
  -------------------------------------------------------
  T7GwHDNk4kGPwe80                    aB3kR9mNpQ2x
  AnotherToken123                     xY7wZ1qMnP5r
```

### Показать пароль конкретного пользователя

```bash
python auth-proxy/manage_passwords.py show T7GwHDNk4kGPwe80
```

### Удалить пароль (открыть доступ)

```bash
python auth-proxy/manage_passwords.py remove T7GwHDNk4kGPwe80
```

---

## Как это работает

```
Пользователь → nginx (443) → auth-proxy:8080 → subscription-page:3010
```

1. Пользователь заходит на `https://rmnw.sub.mooo.com/TOKEN`
2. Auth-proxy проверяет куку сессии
3. Если куки нет — редирект на `/TOKEN/login` (форма ввода пароля)
4. После верного пароля — устанавливается сессионная кука (httponly, secure)
5. Последующие запросы идут напрямую на subscription-page
6. Если для токена нет пароля в базе — страница открыта без защиты

## Сессии

- TTL по умолчанию: 24 часа (меняется через `SESSION_TTL_HOURS` в .env)
- Кука: httponly + secure (только через HTTPS)
- При перезапуске контейнера старые сессии инвалидируются автоматически
  (если не задан фиксированный SESSION_SECRET в .env)

## Безопасность

- Пароли хранятся как SHA-256 хеши
- Сессионные токены подписаны HMAC-SHA256
- Кука недоступна из JavaScript (httponly)
