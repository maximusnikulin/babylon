export function statsHtml(): string {
  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Remnawave Stats</title>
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
      border-radius: 20px;
      padding: 48px 56px;
      text-align: center;
      box-shadow: 0 24px 64px rgba(0,0,0,0.5);
      min-width: 280px;
    }
    .label {
      font-size: 13px;
      font-weight: 500;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #64748b;
      margin-bottom: 16px;
    }
    .count {
      font-size: 80px;
      font-weight: 700;
      line-height: 1;
      color: #6366f1;
      letter-spacing: -2px;
      transition: opacity 0.3s;
    }
    .count.loading { opacity: 0.3; }
    .updated { margin-top: 16px; font-size: 12px; color: #475569; }
    .error { margin-top: 16px; font-size: 13px; color: #f87171; }
  </style>
</head>
<body>
  <div class="card">
    <div class="label">Всего пользователей</div>
    <div class="count loading" id="count">—</div>
    <div class="updated" id="updated"></div>
    <div class="error" id="error"></div>
  </div>
  <script>
    const countEl   = document.getElementById('count');
    const updatedEl = document.getElementById('updated');
    const errorEl   = document.getElementById('error');

    async function fetchStats() {
      try {
        const res = await fetch('/stats/data');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const { total } = await res.json();
        countEl.textContent = total;
        countEl.classList.remove('loading');
        errorEl.textContent = '';
        updatedEl.textContent = 'Обновлено: ' + new Date().toLocaleTimeString('ru');
      } catch (e) {
        errorEl.textContent = 'Ошибка: ' + e.message;
        countEl.classList.add('loading');
      }
    }

    fetchStats();
    setInterval(fetchStats, 30_000);
  </script>
</body>
</html>`;
}
