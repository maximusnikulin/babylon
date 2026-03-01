# Babylon

VPN-сервер на базе Remnawave (Xray с веб-панелью) в Docker для Ubuntu 24.04.

## Что внутри

- **Remnawave** — панель управления Xray: VLESS + Reality, управление пользователями, мониторинг
- **Nginx** — HTTPS reverse proxy для панели и страницы подписки на порту 2053
- **Remnawave Subscription Page** — страница подписки (опционально)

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

1. Открыть панель: `https://<домен>:2053`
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

Всё управление через веб-панель (`https://<домен>:2053`):
- Добавление/удаление пользователей и подписок
- Настройка протоколов и routing
- Мониторинг трафика и нод
- Генерация ссылок для клиентов

## Порты

| Порт | Сервис | Описание |
|------|--------|----------|
| 2053 | remnawave-nginx → remnawave | Панель управления (HTTPS) |
| 2053 | remnawave-nginx → remnawave-subscription-page | Страница подписки (HTTPS, `/sub/`) |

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
│       ├── fullchain.pem        # сертификат панели
│       ├── privkey.key          # ключ панели
│       ├── <prefix>.fullchain.pem  # сертификат с префиксом (например sub.fullchain.pem)
│       └── <prefix>.privkey.key    # ключ с префиксом
└── scripts/
    ├── gen-env.sh               # генерация .env с рандомными секретами
    ├── gen-cert.sh              # выпуск Let's Encrypt сертификата через acme.sh
    ├── gen-node.sh              # создание ~/remnawave-node/docker-compose.yml для ноды
    ├── update-geo.sh            # скачать geoip.dat/geosite.dat в geo-data/
    └── rerun-and-cron.sh        # настройка cron на хосте
```

## SSL-сертификат

Сертификат выпускается через [acme.sh](https://github.com/acmesh-official/acme.sh) с ALPN-challenge на порту 8443:

```bash
./scripts/gen-cert.sh                        # интерактивный режим
./scripts/gen-cert.sh -d example.com         # через флаги
./scripts/gen-cert.sh -p sub                 # с префиксом → sub.fullchain.pem, sub.privkey.key
./scripts/gen-cert.sh -f                     # принудительный перевыпуск
```

Скрипт последовательно запрашивает: домен → email → префикс (Enter — без префикса).

| Флаг | Описание | По умолчанию |
|------|----------|--------------|
| `-d` | Домен | интерактивный ввод |
| `-e` | Email для acme.sh | `janise105@atomicmail.io` |
| `-p` | Префикс для имён файлов | интерактивный ввод |
| `-f` | Принудительный перевыпуск | — |

Сертификаты сохраняются в `nginx-data/cert/`.

Если `acme.sh` не установлен — установится автоматически.

> Порт 8443 должен быть открыт на время выпуска сертификата.

## Требования

- Docker + Docker Compose
- Домен, указывающий на IP сервера
