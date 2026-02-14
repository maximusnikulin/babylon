# Babylon

VPN-сервер на базе 3X-UI (Xray с веб-панелью) в Docker для Ubuntu 24.04.

## Что внутри

- **3X-UI** — веб-панель для Xray: VLESS + Reality, управление пользователями, мониторинг
- **Nginx** — страница-заглушка на порту 80 для маскировки сервера
- **AdGuard Home** — DNS-блокировка рекламы (порт 53, веб-панель на 3000)

## Быстрый старт

```bash
git clone git@github.com:maximusnikulin/babylon.git
cd babylon

# Сгенерировать самоподписанный сертификат для HTTPS панели
./scripts/gen-cert.sh            # IP определится автоматически
# или: ./scripts/gen-cert.sh 1.2.3.4

docker compose up -d
```

После запуска:
1. Открыть панель 3X-UI: `https://<IP>:2053`
2. Войти с дефолтными кредами: `admin` / `admin`
3. **Сменить пароль** в настройках панели
4. Указать пути к сертификату в Settings → Panel Configuration:
   - Panel Cert File Path: `/root/cert/server.crt`
   - Panel Key File Path: `/root/cert/server.key`
5. Перезапустить панель, после чего она доступна по HTTPS
6. Создать inbound (VLESS + Reality) через панель
7. Добавить клиентов и получить ссылки для подключения

## Управление

Всё управление через веб-панель 3X-UI (`https://<IP>:2053`):
- Добавление/удаление пользователей
- Настройка протоколов и routing
- Мониторинг трафика
- Генерация ссылок и QR-кодов

## Требования

- Docker + Docker Compose
