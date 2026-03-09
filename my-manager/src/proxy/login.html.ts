export function loginHtml(userToken: string, error = false, next = ''): string {
  const errorBlock = error
    ? '<p class="error">Неверный пароль. Попробуйте снова.</p>'
    : '';
  const action = next
    ? `/${userToken}/login?next=${encodeURIComponent(next)}`
    : `/${userToken}/login`;

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Вход</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0f0f13;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      color: #e2e8f0;
    }
    .card {
      background: #1a1a24;
      border: 1px solid #2d2d3d;
      border-radius: 16px;
      padding: 40px;
      width: 100%;
      max-width: 380px;
      box-shadow: 0 20px 60px rgba(0,0,0,0.5);
    }
    .logo { text-align: center; margin-bottom: 32px; }
    .logo svg { width: 48px; height: 48px; color: #6366f1; }
    h1 { font-size: 22px; font-weight: 600; text-align: center; margin-bottom: 6px; color: #f1f5f9; }
    .subtitle { text-align: center; font-size: 13px; color: #64748b; margin-bottom: 28px; }
    label { display: block; font-size: 13px; font-weight: 500; color: #94a3b8; margin-bottom: 8px; }
    input[type=password] {
      width: 100%; padding: 12px 16px;
      background: #0f0f18; border: 1px solid #2d2d3d;
      border-radius: 10px; color: #f1f5f9; font-size: 15px;
      outline: none; transition: border-color 0.2s;
    }
    input[type=password]:focus { border-color: #6366f1; }
    button {
      margin-top: 20px; width: 100%; padding: 13px;
      background: #6366f1; color: #fff; border: none;
      border-radius: 10px; font-size: 15px; font-weight: 600;
      cursor: pointer; transition: background 0.2s, transform 0.1s;
    }
    button:hover { background: #4f46e5; }
    button:active { transform: scale(0.98); }
    .error { margin-top: 14px; color: #f87171; font-size: 13px; text-align: center; }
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
    <form method="POST" action="${action}">
      <label for="password">Пароль</label>
      <input type="password" id="password" name="password" autofocus autocomplete="current-password" placeholder="••••••••" required minlength="6">
      <button type="submit">Войти</button>
      ${errorBlock}
    </form>
  </div>
</body>
</html>`;
}
