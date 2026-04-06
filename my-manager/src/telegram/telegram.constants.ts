export const CMD_START = { command: 'start', description: 'Начать' };
export const CMD_ME = { command: 'me', description: 'Моя подписка' };
export const CMD_SUPPORT = { command: 'support', description: 'Поддержка' };
export const CMD_REMIND_ME = { command: 'remind_me', description: 'Разослать уведомления истекающим' };
export const CMD_PAY_DEBUG = { command: 'pay_debug', description: 'Кнопка оплаты (debug)' };
export const CMD_REMOVE = { command: 'remove', description: 'Удалить пользователя по shortUuid' };
export const CMD_INVITE = { command: 'invite', description: 'Создать инвайт-код' };

export const BTN_MY_SUBSCRIPTION = 'Моя подписка';
export const BTN_SUPPORT = 'Поддержка';
export const BTN_PAY = `💳 Оплатить 1 месяц — ${process.env.SUBSCRIPTION_PRICE ?? '179'} руб`;

export const MSG_WELCOME =
  '🌐 Привет, я JuluVPN! 👋\n' +  
  '▶️ YouTube — качество 4K? Легко\n' +
  '✈️ Telegram — как будто VPN и нет вовсе\n' +
  '🤖 ChatGPT & 🧠 Claude — твои AI-друзья всегда на связи\n\n' +  
  'Готов? Поехали! Жми «Моя подписка» и получишь 7 дней бесплатно 👇';

export const MSG_SUPPORT =
  'Напишите ваш вопрос — мы ответим как можно скорее 💬\n\nЧтобы вернуться, нажми «Моя подписка».';

export const MSG_NOT_REGISTERED =
  'Ты ещё не зарегистрирован. Нажми /start, чтобы начать.';

export const MSG_SUBSCRIPTION_ERROR =
  'Произошла ошибка при создании подписки. Напишите в поддержку быстро все решим 😎';

export const MSG_DEBUG_PAY =
  '[DEBUG] Кнопка оплаты без проверки подписки (/pay_debug):';

export const MSG_EXPIRY_NOTIFICATION =
  '⏳ Твоя подписка истекает завтра!\nЕсли нужна помощь — напиши в поддержку.';

export const MSG_REMIND_ME_DONE = (count: number) =>
  `Уведомления отправлены: ${count} пользователей.`;

export const msgExpireDate = (formatted: string) =>
  `\nПодписка действует до ${formatted}`;

export const msgSubscriptionPage = (subUrl: string, shortUuid: string | null, expireText = '') =>
  `[Твоя страница подписки](${subUrl})${expireText}\n\nID: \`${shortUuid ?? '—'}\``;

export const msgNewUser = (subUrl: string, shortUuid: string) =>
  `[Твоя страница подписки](${subUrl})\n\nID: \`${shortUuid}\`\n\nПробный период — 7 дней. После окончания оплати подписку, чтобы продолжить пользоваться.`;

export const MSG_INVITE_PROMPT =
  '🔑 Введите пригласительный код, чтобы получить доступ:';

export const MSG_INVITE_INVALID =
  '❌ Неверный или уже использованный код. Попробуйте ещё раз или обратитесь к тому, кто вас пригласил.';

export const msgInviteCreated = (code: string) =>
  `✅ Инвайт-код создан: \`${code}\`\n\nПередайте его пользователю — он одноразовый.`;
