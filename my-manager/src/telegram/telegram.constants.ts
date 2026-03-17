export const CMD_START = { command: 'start', description: 'Начать' };
export const CMD_ME = { command: 'me', description: 'Моя подписка' };
export const CMD_SUPPORT = { command: 'support', description: 'Поддержка' };
export const CMD_REMIND_ME = { command: 'remind_me', description: 'Разослать уведомления истекающим' };
export const CMD_PAY_DEBUG = { command: 'pay_debug', description: 'Кнопка оплаты (debug)' };
export const CMD_REMOVE = { command: 'remove', description: 'Удалить пользователя по telegramId' };

export const BTN_MY_SUBSCRIPTION = 'Моя подписка';
export const BTN_SUPPORT = 'Поддержка';
export const BTN_PAY = `💳 Оплатить 1 месяц — ${process.env.SUBSCRIPTION_PRICE ?? '179'} руб`;

export const MSG_WELCOME =
  '🌐 Привет, я JuluVPN! 👋\n' +
  'Ты только что нашёл своего нового лучшего друга в интернете. Больше никаких "этот контент недоступен в вашем регионе" — забудь как страшный сон 😤\n\n' +
  '🖥 Три сервера — выбирай любой:\n' +
  'Не зашёл один? Переключись на другой. Всё просто, как переключить трек в плейлисте 🎵\n\n' +
  '📦 Целых 300 ГБ в месяц — и это не шутка:\n' +
  'Серьёзно, 300 ГБ — это дофига. Можешь листать Reels, смотреть YouTube и сидеть в Telegram сутками — и всё равно останется 😄\n\n' +
  '🔥 Всё что ты любишь — летает:\n\n' +
  '📸 Instagram — Reels без буферизации\n' +
  '▶️ YouTube — качество 4K? Легко\n' +
  '✈️ Telegram — как будто VPN и нет вовсе\n' +
  '🤖 ChatGPT & 🧠 Claude — твои AI-друзья всегда на связи\n\n' +
  'Готов? Поехали! Жми «Моя подписка» и получишь 7 дней бесплатно 👇';

export const MSG_SUPPORT =
  'По всем вопросам пишите сюда — скоро добавим контакты поддержки.';

export const MSG_NOT_REGISTERED =
  'Ты ещё не зарегистрирован. Нажми /start, чтобы начать.';

export const MSG_SUBSCRIPTION_ERROR =
  'Произошла ошибка при создании подписки. Напишите в поддержку быстро все решим 😎';

export const MSG_DEBUG_PAY =
  '[DEBUG] Кнопка оплаты без проверки подписки (/pay_debug):';

export const MSG_EXPIRY_NOTIFICATION =
  '⏳ Твоя подписка истекает завтра!\nОплати, чтобы не потерять доступ.';

export const MSG_REMIND_ME_DONE = (count: number) =>
  `Уведомления отправлены: ${count} пользователей.`;

export const msgExpireDate = (formatted: string) =>
  `\nПодписка действует до: ${formatted}`;

export const msgSubscriptionPage = (subUrl: string, expireText = '') =>
  `Твоя страница подписки:\n${subUrl}${expireText}`;

export const msgNewUser = (subUrl: string, password: string | null) =>
  `Вот твоя ссылка на подписку:\n${subUrl}${password ? `\n\nПароль: ${password}` : ''}\n\nПробный период — 7 дней. После окончания оплати подписку, чтобы продолжить пользоваться.`;
