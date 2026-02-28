# Babylon

VPN-сервер на базе Remnawave (Xray с веб-панелью) в Docker для Ubuntu 24.04.

## Что внутри

- **Remnawave** — панель управления Xray: VLESS + Reality, управление пользователями, мониторинг
- **Remnawave Node** — Xray-core, обрабатывает VPN-трафик на порту 443
- **Nginx** — HTTPS reverse proxy для панели на порту 443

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

1. Открыть панель: `https://<домен>`
2. Войти с дефолтными кредами: `admin` / `admin`
3. **Сменить пароль**
4. Добавить node (Nodes → Management → +):
   - Указать адрес сервера и порт
   - Панель сгенерирует docker-compose конфигурацию ноды
   - Скопировать содержимое и запустить `./scripts/gen-node.sh` — создаст `~/remnawave-node/docker-compose.yml`
   - Запустить ноду: `cd ~/remnawave-node && docker compose up -d`
5. Создать inbound (VLESS + Reality) через панель
6. Добавить пользователей и получить ссылки для подключения

## Управление

Всё управление через веб-панель (`https://<домен>`):
- Добавление/удаление пользователей и подписок
- Настройка протоколов и routing
- Мониторинг трафика и нод
- Генерация ссылок для клиентов

## Порты

| Порт | Сервис | Описание |
|------|--------|----------|
| 443 | remnawave-nginx → remnawave | Панель управления (HTTPS) |
| 443 | remnawave-node | Xray VPN-трафик (профиль `node`) |

## Структура

```
babylon/
├── docker-compose.yml
├── .env.sample                  # шаблон переменных окружения
├── nginx-data/
│   ├── nginx.conf               # HTTPS reverse proxy конфиг
│   └── cert/                    # SSL-сертификаты (в .gitignore)
│       ├── fullchain.pem
│       └── privkey.key
└── scripts/
    ├── gen-env.sh               # генерация .env с рандомными секретами
    ├── gen-cert.sh              # выпуск Let's Encrypt сертификата через acme.sh
    ├── gen-node.sh              # создание ~/remnawave-node/docker-compose.yml для ноды
    ├── update-geo.sh            # скачать geoip.dat/geosite.dat
    └── rerun-and-cron.sh        # настройка cron на хосте
```

## SSL-сертификат

Сертификат выпускается через [acme.sh](https://github.com/acmesh-official/acme.sh) с ALPN-challenge на порту 8443:

```bash
./scripts/gen-cert.sh        # выпустить сертификат
./scripts/gen-cert.sh -f     # принудительно перевыпустить
```

Скрипт запросит домен и email интерактивно. Если `acme.sh` не установлен — установится автоматически. После успешного выпуска автоматически обновляет `server_name` в `nginx-data/nginx.conf`. Результат — `nginx-data/cert/fullchain.pem` и `nginx-data/cert/privkey.key`.

> Порт 8443 должен быть открыт на время выпуска сертификата.

## Требования

- Docker + Docker Compose
- Домен, указывающий на IP сервера
