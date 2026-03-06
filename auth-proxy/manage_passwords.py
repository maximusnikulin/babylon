#!/usr/bin/env python3
"""
manage_passwords.py — управление паролями для auth-proxy

Использование:
  python manage_passwords.py set <token> <password>    — установить пароль
  python manage_passwords.py set <token>               — установить случайный пароль
  python manage_passwords.py remove <token>            — удалить пароль (открыть доступ)
  python manage_passwords.py list                      — список всех токенов
  python manage_passwords.py show <token>              — показать пароль в открытом виде (если хранится)
"""

import sys
import json
import hashlib
import secrets
import string
import os
from pathlib import Path

PASSWORDS_FILE = Path(os.getenv("PASSWORDS_FILE", "/data/passwords.json"))
PLAINTEXT_FILE = Path(os.getenv("PLAINTEXT_FILE", "/data/passwords_plain.json"))


def load_json(path: Path) -> dict:
    if path.exists():
        try:
            return json.loads(path.read_text())
        except Exception:
            return {}
    return {}


def save_json(path: Path, data: dict):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False))


def gen_password(length: int = 12) -> str:
    alphabet = string.ascii_letters + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(length))


def hash_password(pw: str) -> str:
    return hashlib.sha256(pw.encode()).hexdigest()


def cmd_set(token: str, password: str | None = None):
    if not password:
        password = gen_password()
        print(f"  Сгенерирован пароль: {password}")

    hashes = load_json(PASSWORDS_FILE)
    plain = load_json(PLAINTEXT_FILE)

    hashes[token] = hash_password(password)
    plain[token] = password

    save_json(PASSWORDS_FILE, hashes)
    save_json(PLAINTEXT_FILE, plain)

    print(f"  ✅ Токен:    {token}")
    print(f"  🔑 Пароль:   {password}")


def cmd_remove(token: str):
    hashes = load_json(PASSWORDS_FILE)
    plain = load_json(PLAINTEXT_FILE)

    if token not in hashes:
        print(f"  ⚠️  Токен {token} не найден")
        return

    del hashes[token]
    plain.pop(token, None)

    save_json(PASSWORDS_FILE, hashes)
    save_json(PLAINTEXT_FILE, plain)
    print(f"  ✅ Пароль для {token} удалён (страница открыта)")


def cmd_list():
    hashes = load_json(PASSWORDS_FILE)
    plain = load_json(PLAINTEXT_FILE)

    if not hashes:
        print("  Нет защищённых токенов")
        return

    print(f"  {'ТОКЕН':<35} {'ПАРОЛЬ'}")
    print("  " + "-" * 55)
    for token in hashes:
        pw = plain.get(token, "(неизвестен)")
        print(f"  {token:<35} {pw}")


def cmd_show(token: str):
    plain = load_json(PLAINTEXT_FILE)
    if token not in plain:
        print(f"  ⚠️  Пароль для {token} не найден")
        return
    print(f"  Токен:  {token}")
    print(f"  Пароль: {plain[token]}")


def main():
    args = sys.argv[1:]
    if not args:
        print(__doc__)
        sys.exit(0)

    cmd = args[0]

    if cmd == "set":
        if len(args) < 2:
            print("  Ошибка: укажите токен")
            sys.exit(1)
        token = args[1]
        password = args[2] if len(args) > 2 else None
        cmd_set(token, password)

    elif cmd == "remove":
        if len(args) < 2:
            print("  Ошибка: укажите токен")
            sys.exit(1)
        cmd_remove(args[1])

    elif cmd == "list":
        cmd_list()

    elif cmd == "show":
        if len(args) < 2:
            print("  Ошибка: укажите токен")
            sys.exit(1)
        cmd_show(args[1])

    else:
        print(f"  Неизвестная команда: {cmd}")
        print(__doc__)
        sys.exit(1)


if __name__ == "__main__":
    main()