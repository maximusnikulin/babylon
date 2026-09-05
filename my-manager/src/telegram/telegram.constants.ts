export const CMD_START = { command: 'start', description: 'Начать' };
export const CMD_ME = { command: 'me', description: 'Моя подписка' };
export const CMD_SUPPORT = { command: 'support', description: 'Поддержка' };
export const CMD_REMIND_ME = { command: 'remind_me', description: 'Разослать уведомления истекающим' };
export const CMD_PAY_DEBUG = { command: 'pay_debug', description: 'Кнопка оплаты (debug)' };
export const CMD_REMOVE = { command: 'remove', description: 'Удалить пользователя по shortUuid' };
export const CMD_INVITE = { command: 'invite', description: 'Создать инвайт-код' };
export const CMD_NEWS = { command: 'news', description: 'Рассылка всем пользователям' };

export const BTN_MY_SUBSCRIPTION = 'Моя подписка';
export const BTN_SUPPORT = 'Поддержка';
export const BTN_PAY = `💳 Оплатить 1 месяц — ${process.env.SUBSCRIPTION_PRICE ?? '179'} руб`;
export const BTN_I_PAID = 'Я оплатил';
export const BTN_EXTEND = 'Продлить';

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

export const MSG_NEWS_USAGE = 'Использование: /news <текст рассылки>';

export const MSG_NEWS_DONE = (sent: number, failed: number) =>
  `Рассылка завершена: ${sent} отправлено, ${failed} ошибок.`;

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

export const MSG_PAID_PENDING =
  '⏳ Заявка отправлена, ждём подтверждения';

export const MSG_PAID_ALREADY_PENDING =
  'Заявка уже отправлена, ждём подтверждения';

export const MSG_REQUEST_NOT_FOUND =
  'Заявка не найдена, попросите пользователя нажать «Я оплатил» заново';

export const MSG_ALREADY_EXTENDED = 'Уже продлено';

export const MSG_EXTEND_FAILED =
  'Ошибка при продлении, попробуйте ещё раз';

export const msgSubscriptionStillActive = (formatted: string) =>
  `Подписка активна до ${formatted}`;

export const msgPaymentRequest = (p: {
  username?: string;
  telegramId: number;
  shortUuid: string | null;
  expireFormatted: string;
}) => {
  const who = p.username ? `@${p.username}` : `ID ${p.telegramId}`;
  return (
    `💳 Заявка на продление\n\n` +
    `Пользователь: ${who} (${p.telegramId})\n` +
    `ID: ${p.shortUuid ?? '—'}\n` +
    `Подписка до: ${p.expireFormatted}`
  );
};

export const msgRequestApproved = (formatted: string, approver: string) =>
  `✅ Продлено до ${formatted} (${approver})`;

export const msgSubscriptionExtended = (formatted: string) =>
  `✅ Подписка продлена до ${formatted}`;
