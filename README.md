# Babylon

VPN-сервер на базе Remnawave (Xray с веб-панелью) в Docker для Ubuntu 24.04.

## Что внутри

- **Remnawave** — панель управления Xray: VLESS + Reality, управление пользователями, мониторинг
- **Remnawave Node** — Xray-core, обрабатывает VPN-трафик на порту 443
- **Nginx** — HTTPS reverse proxy для панели (порт 2053) + заглушка на порту 80
- **AdGuard Home** — DNS-блокировка рекламы (порт 53, веб-панель на 3080)

## Быстрый старт

```bash
git clone git@github.com:maximusnikulin/babylon.git
cd babylon

# 1. Сгенерировать .env с рандомными секретами
./scripts/gen-env.sh

# 2. Сгенерировать самоподписанный сертификат для HTTPS
./scripts/gen-cert.sh            # IP определится автоматически

# 3. Запустить
docker compose up -d
```

## Настройка после запуска

1. Открыть панель: `https://<IP>:2053`
2. Войти с дефолтными кредами: `admin` / `admin`
3. **Сменить пароль**
4. Добавить node (Nodes → Management → +):
   - Указать адрес сервера и порт
   - Панель сгенерирует конфигурацию ноды
   - Сохранить переменные `SECRET_KEY` и `NODE_PORT` в файл `.env.node` в корне проекта
   - Запустить ноду: `docker compose --profile node up -d`
5. Создать inbound (VLESS + Reality) через панель
6. Добавить пользователей и получить ссылки для подключения

## Управление

Всё управление через веб-панель (`https://<IP>:2053`):
- Добавление/удаление пользователей и подписок
- Настройка протоколов и routing
- Мониторинг трафика и нод
- Генерация ссылок для клиентов

## Порты

| Порт | Сервис | Описание |
|------|--------|----------|
| 443 | remnawave-node | Xray VPN-трафик |
| 2053 | nginx → remnawave | Панель управления (HTTPS) |
| 80 | nginx | Страница-заглушка |
| 53 | adguardhome | DNS |
| 3080 | adguardhome | Веб-панель AdGuard |

## Требования

- Docker + Docker Compose
