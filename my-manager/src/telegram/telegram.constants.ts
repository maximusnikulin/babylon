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
  'Пока ты читаешь это сообщение, JuluVPN уже мог бы тебя подключить 😄 ' +
  'Никаких инструкций на 40 страниц, никакого "позвони в поддержку" — ' +
  'просто нажал кнопку и летишь на полной скорости 🚀 ' +
  'И да, стоит это меньше, чем ты тратишь на кофе по дороге на работу ☕\n\n' +
  'Если готов — жми «Моя подписка» 👇';

export const MSG_SUPPORT =
  'По всем вопросам пишите сюда — скоро добавим контакты поддержки.';

export const MSG_NOT_REGISTERED =
  'Ты ещё не зарегистрирован. Нажми /start, чтобы начать.';

export const MSG_SUBSCRIPTION_ERROR =
  'Произошла ошибка при создании подписки. Попробуй позже.';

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
