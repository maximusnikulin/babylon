import os
import json
import hmac
import hashlib
import secrets
import httpx
from datetime import datetime, timedelta
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, Request, Response, Form, HTTPException
from fastapi.responses import HTMLResponse, RedirectResponse
import uvicorn

app = FastAPI()

PASSWORDS_FILE = Path(os.getenv("PASSWORDS_FILE", "/data/passwords.json"))
SESSION_SECRET = os.getenv("SESSION_SECRET", secrets.token_hex(32))
SESSION_TTL_HOURS = int(os.getenv("SESSION_TTL_HOURS", "24"))
UPSTREAM = os.getenv("UPSTREAM_URL", "http://remnawave-subscription-page:3010")
COOKIE_NAME = "sub_session"

# ---------------------------------------------------------------------------
# Password storage helpers
# ---------------------------------------------------------------------------

def load_passwords() -> dict:
    if PASSWORDS_FILE.exists():
        try:
            return json.loads(PASSWORDS_FILE.read_text())
        except Exception:
            return {}
    return {}


def make_session_token(user_token: str) -> str:
    """Create a signed session token: base64(token:timestamp):hmac"""
    expires = int((datetime.utcnow() + timedelta(hours=SESSION_TTL_HOURS)).timestamp())
    payload = f"{user_token}:{expires}"
    sig = hmac.new(SESSION_SECRET.encode(), payload.encode(), hashlib.sha256).hexdigest()
    return f"{payload}:{sig}"


def verify_session_token(cookie: str, user_token: str) -> bool:
    try:
        parts = cookie.rsplit(":", 2)
        if len(parts) != 3:
            return False
        token, expires_str, sig = parts
        expires = int(expires_str)
        if token != user_token:
            return False
        if datetime.utcnow().timestamp() > expires:
            return False
        payload = f"{token}:{expires}"
        expected_sig = hmac.new(SESSION_SECRET.encode(), payload.encode(), hashlib.sha256).hexdigest()
        return hmac.compare_digest(sig, expected_sig)
    except Exception:
        return False


def check_password(user_token: str, password: str) -> bool:
    passwords = load_passwords()
    stored = passwords.get(user_token)
    if not stored:
        return False
    # stored as sha256 hash
    pw_hash = hashlib.sha256(password.encode()).hexdigest()
    return hmac.compare_digest(pw_hash, stored)


# ---------------------------------------------------------------------------
# Login page HTML
# ---------------------------------------------------------------------------

def login_html(user_token: str, error: bool = False) -> str:
    error_block = '<p class="error">Неверный пароль. Попробуйте снова.</p>' if error else ""
    return f"""<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Вход</title>
  <style>
    *, *::before, *::after {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0f0f13;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      color: #e2e8f0;
    }}
    .card {{
      background: #1a1a24;
      border: 1px solid #2d2d3d;
      border-radius: 16px;
      padding: 40px;
      width: 100%;
      max-width: 380px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.5);
    }}
    .logo {{
      text-align: center;
      margin-bottom: 32px;
    }}
    .logo svg {{
      width: 48px;
      height: 48px;
      color: #6366f1;
    }}
    h1 {{
      font-size: 22px;
      font-weight: 600;
      text-align: center;
      margin-bottom: 6px;
      color: #f1f5f9;
    }}
    .subtitle {{
      text-align: center;
      font-size: 13px;
      color: #64748b;
      margin-bottom: 28px;
    }}
    label {{
      display: block;
      font-size: 13px;
      font-weight: 500;
      color: #94a3b8;
      margin-bottom: 8px;
    }}
    input[type=password] {{
      width: 100%;
      padding: 12px 16px;
      background: #0f0f18;
      border: 1px solid #2d2d3d;
      border-radius: 10px;
      color: #f1f5f9;
      font-size: 15px;
      outline: none;
      transition: border-color 0.2s;
    }}
    input[type=password]:focus {{
      border-color: #6366f1;
    }}
    button {{
      margin-top: 20px;
      width: 100%;
      padding: 13px;
      background: #6366f1;
      color: #fff;
      border: none;
      border-radius: 10px;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s, transform 0.1s;
    }}
    button:hover {{ background: #4f46e5; }}
    button:active {{ transform: scale(0.98); }}
    .error {{
      margin-top: 14px;
      color: #f87171;
      font-size: 13px;
      text-align: center;
    }}
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
      </svg>
    </div>
    <h1>Страница подписки</h1>
    <p class="subtitle">Введите пароль для доступа</p>
    <form method="POST" action="/{user_token}/login">
      <label for="password">Пароль</label>
      <input type="password" id="password" name="password" autofocus autocomplete="current-password" placeholder="••••••••" required minlength="6">
      <button type="submit">Войти</button>
      {error_block}
    </form>
  </div>
</body>
</html>"""


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.get("/{user_token}/login", response_class=HTMLResponse)
async def login_page(user_token: str):
    return HTMLResponse(login_html(user_token))


@app.post("/{user_token}/login")
async def login_submit(user_token: str, password: str = Form(...)):
    passwords = load_passwords()

    # If no password set for this token — deny
    if user_token not in passwords:
        return HTMLResponse(login_html(user_token, error=True), status_code=401)

    if not check_password(user_token, password):
        return HTMLResponse(login_html(user_token, error=True), status_code=401)

    session_token = make_session_token(user_token)
    response = RedirectResponse(url=f"/{user_token}", status_code=303)
    response.set_cookie(
        key=COOKIE_NAME,
        value=session_token,
        httponly=True,
        secure=True,
        samesite="lax",
        max_age=SESSION_TTL_HOURS * 3600,
    )
    return response


STATIC_PREFIXES = ("assets/", "favicon", "_next/", "static/")


@app.api_route("/{user_token}", methods=["GET", "HEAD"])
@app.api_route("/{user_token}/{path:path}", methods=["GET", "HEAD", "POST"])
async def proxy(request: Request, user_token: str, path: str = ""):
    # Static assets — proxy without auth
    full_path = f"{user_token}/{path}" if path else user_token
    if any(full_path.startswith(p) for p in STATIC_PREFIXES):
        return await _proxy_request(request, user_token, path)

    passwords = load_passwords()

    # Check session cookie
    cookie = request.cookies.get(COOKIE_NAME, "")
    if not verify_session_token(cookie, user_token):
        return RedirectResponse(url=f"/{user_token}/login", status_code=303)

    return await _proxy_request(request, user_token, path)


async def _proxy_request(request: Request, user_token: str, path: str) -> Response:
    url = f"{UPSTREAM}/{user_token}"
    if path:
        url += f"/{path}"
    if request.url.query:
        url += f"?{request.url.query}"

    # Чистим заголовки — убираем всё что httpx проставит сам
    skip_headers = {
        "host", "content-length", "transfer-encoding",
        "connection", "keep-alive", "upgrade", "te", "trailers"
    }
    headers = {
        k: v for k, v in request.headers.items()
        if k.lower() not in skip_headers
    }

    body = await request.body()

    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.request(
            method=request.method,
            url=url,
            headers=headers,
            content=body if body else None,
        )

    # Чистим заголовки ответа
    skip_response_headers = {
        "transfer-encoding", "connection", "keep-alive"
    }
    response_headers = {
        k: v for k, v in resp.headers.items()
        if k.lower() not in skip_response_headers
    }

    return Response(
        content=resp.content,
        status_code=resp.status_code,
        headers=response_headers,
        media_type=resp.headers.get("content-type"),
    )


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8080)