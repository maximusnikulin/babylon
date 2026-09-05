import {
  Injectable,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  Logger,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Telegraf, Markup } from 'telegraf';
import { Cron } from '@nestjs/schedule';
import { User } from '../users/user.entity';
import { UserService } from '../users/user.service';
import { YookassaService } from '../payment/yookassa.service';
import { InviteService } from '../invites/invite.service';
import {
  CMD_START,
  CMD_ME,
  CMD_SUPPORT,
  CMD_REMIND_ME,
  CMD_PAY_DEBUG,
  CMD_REMOVE,
  CMD_INVITE,
  CMD_NEWS,
  BTN_PAY,
  BTN_MY_SUBSCRIPTION,
  BTN_SUPPORT,
  BTN_I_PAID,
  BTN_EXTEND,
  MSG_DEBUG_PAY,
  MSG_EXPIRY_NOTIFICATION,
  MSG_INVITE_INVALID,
  MSG_INVITE_PROMPT,
  MSG_NOT_REGISTERED,
  MSG_SUPPORT,
  MSG_REMIND_ME_DONE,
  MSG_NEWS_USAGE,
  MSG_NEWS_DONE,
  MSG_SUBSCRIPTION_ERROR,
  MSG_WELCOME,
  MSG_PAID_PENDING,
  MSG_PAID_ALREADY_PENDING,
  MSG_REQUEST_NOT_FOUND,
  MSG_ALREADY_EXTENDED,
  MSG_EXTEND_FAILED,
  msgExpireDate,
  msgInviteCreated,
  msgNewUser,
  msgSubscriptionPage,
  msgSubscriptionStillActive,
  msgPaymentRequest,
  msgRequestApproved,
  msgSubscriptionExtended,
} from './telegram.constants';

type PaymentRequest = {
  userUuid: string;
  status: 'pending' | 'approved';
  createdAt: Date;
  approvedAt?: Date;
  approvedBy?: string;
  userChatId?: number;
  userMessageId?: number;
  adminChatId?: number;
  adminMessageId?: number;
};

function formatDateRu(date: Date): string {
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Moscow',
  });
}

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const SUB_PANEL_URL = process.env.SUB_PANEL_URL || '';
const PAY_BASE_URL = process.env.PAY_BASE_URL || '';
const SUPPORT_GROUP_ID = process.env.TELEGRAM_SUPPORT_ID || '';
const ADMIN_IDS = new Set(
  (process.env.ADMIN_TELEGRAM_IDS || '').split(',').map((s) => s.trim()).filter(Boolean),
);

@Injectable()
export class TelegramBotService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(TelegramBotService.name);
  private bot: Telegraf;
  private readonly supportMode = new Set<string>(); // telegramId → в режиме поддержки
  private readonly inviteAwait = new Set<string>(); // telegramId → ожидает ввода инвайт-кода
  private readonly nonDbTopics = new Map<string, number>(); // telegramId → topicId (незарегистрированные)
  private readonly paymentRequests = new Map<string, PaymentRequest>(); // telegramId → заявка

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly userService: UserService,
    @Inject(forwardRef(() => YookassaService))
    private readonly yookassa: YookassaService,
    private readonly inviteService: InviteService,
  ) {}

  onApplicationBootstrap() {
    if (!BOT_TOKEN) {
      this.logger.warn('TELEGRAM_BOT_TOKEN not set — bot disabled');
      return;
    }
    this.bot = new Telegraf(BOT_TOKEN);
    this.bot.catch((err, ctx) => {
      this.logger.error(`Unhandled bot error for update_id=${ctx.update?.update_id}`, err);
    });
    this.registerHandlers();
    this.registerCommands().catch((err) => this.logger.error('Failed to register commands', err));
    this.bot.launch({ dropPendingUpdates: true }).catch((err) => this.logger.error('Bot launch failed', err));
    this.logger.log('Bot launched');
  }

  async onApplicationShutdown() {
    this.bot?.stop('SIGTERM');
    this.logger.log('Bot stopped');
  }

  async sendMessage(chatId: string, text: string): Promise<void> {
    await this.bot?.telegram.sendMessage(chatId, text);
  }

  async notifyAdmin(message: string): Promise<void> {
    await Promise.all(
      [...ADMIN_IDS].map((id) =>
        this.bot?.telegram.sendMessage(id, `⚠️ [webhook] ${message}`).catch(() => {}),
      ),
    );
  }

  private async registerCommands(): Promise<void> {
    const publicCommands = [CMD_START, CMD_ME, CMD_SUPPORT];
    const adminCommands = [...publicCommands, CMD_REMIND_ME, CMD_PAY_DEBUG, CMD_REMOVE, CMD_INVITE, CMD_NEWS];

    await this.bot.telegram.setMyCommands(publicCommands);

    for (const id of ADMIN_IDS) {
      await this.bot.telegram.setMyCommands(
        adminCommands,
        { scope: { type: 'chat', chat_id: Number(id) } },
      );
    }
    this.logger.log('Commands registered');
  }

  private isAdmin(telegramId: number): boolean {
    return ADMIN_IDS.has(telegramId.toString());
  }

  private payButton(payUrl: string) {
    return Markup.inlineKeyboard([Markup.button.url(BTN_PAY, payUrl)]);
  }

  private paidButton() {
    return Markup.inlineKeyboard([Markup.button.callback(BTN_I_PAID, 'paid')]);
  }

  private extendButton(telegramId: string) {
    return Markup.inlineKeyboard([Markup.button.callback(BTN_EXTEND, `extend:${telegramId}`)]);
  }

  private mainKeyboard() {
    return Markup.keyboard([[BTN_MY_SUBSCRIPTION, BTN_SUPPORT]]).resize().persistent();
  }

  private async ensureSupportTopic(
    tgUser: { id: number; username?: string },
    user: User | null,
  ): Promise<number> {
    const existing = user?.supportTopicId ?? this.nonDbTopics.get(tgUser.id.toString());
    if (existing) return existing;

    const topicName = tgUser.username ? `@${tgUser.username}` : `ID ${tgUser.id}`;
    this.logger.log(`creating support topic for ${tgUser.id} (@${tgUser.username})`);
    const topic = await this.bot.telegram.createForumTopic(Number(SUPPORT_GROUP_ID), topicName);
    const topicId = topic.message_thread_id;
    this.logger.log(`support topic created: topicId=${topicId} for tgId=${tgUser.id}`);
    if (user) {
      user.supportTopicId = topicId;
      await this.userRepo.save(user);
    } else {
      this.nonDbTopics.set(tgUser.id.toString(), topicId);
    }
    return topicId;
  }

  private async handleMySubscription(ctx: any): Promise<void> {
    const tgUser = ctx.from;
    if (!tgUser) return;
    this.logger.log(`subscription request from ${tgUser.id} (@${tgUser.username})`);
    this.supportMode.delete(tgUser.id.toString());

    let user = await this.userRepo.findOne({
      where: { telegramId: tgUser.id.toString() },
    });

    if (!user) {
      this.logger.log(`new user ${tgUser.id} (@${tgUser.username}) — requesting invite code`);
      this.inviteAwait.add(tgUser.id.toString());
      await ctx.reply(MSG_INVITE_PROMPT, this.mainKeyboard());
      return;
    }

    this.logger.log(`existing user ${tgUser.id} (@${tgUser.username}) uuid=${user.uuid} shortUuid=${user.shortUuid}`);

    const subUrl = `${SUB_PANEL_URL}/${user.shortUuid ?? user.uuid}`;

    let expireText = '';
    let expireAt: Date | null = null;
    try {
      expireAt = await this.userService.getUserExpireAt(user.uuid);
      if (expireAt) {
        this.logger.log(`expireAt for ${user.uuid}: ${expireAt.toISOString()}`);
        expireText = msgExpireDate(formatDateRu(expireAt));
      }
    } catch (err) {
      this.logger.warn(`Failed to get expireAt for uuid=${user.uuid}`, err);
    }

    const showPaidButton = expireAt !== null && this.userService.isExpiringOrExpired(expireAt);
    await ctx.reply(
      msgSubscriptionPage(subUrl, user.shortUuid, expireText),
      {
        parse_mode: 'Markdown',
        disable_web_page_preview: true,
        ...(showPaidButton ? this.paidButton() : {}),
      },
    );
  }

  private async handlePaid(ctx: any): Promise<void> {
    const tgUser = ctx.from;
    if (!tgUser) return;
    const tgId = tgUser.id.toString();
    this.logger.log(`btn:paid from ${tgId} (@${tgUser.username})`);

    if (this.paymentRequests.get(tgId)?.status === 'pending') {
      await ctx.answerCbQuery(MSG_PAID_ALREADY_PENDING, { show_alert: true });
      await ctx.editMessageReplyMarkup(undefined).catch(() => {});
      return;
    }
    this.paymentRequests.set(tgId, { userUuid: '', status: 'pending', createdAt: new Date() });

    try {
      const user = await this.userRepo.findOne({ where: { telegramId: tgId } });
      if (!user) {
        this.paymentRequests.delete(tgId);
        await ctx.answerCbQuery(MSG_NOT_REGISTERED, { show_alert: true });
        return;
      }

      const expireAt = await this.userService.getUserExpireAt(user.uuid);
      if (expireAt && !this.userService.isExpiringOrExpired(expireAt)) {
        this.paymentRequests.delete(tgId);
        await ctx.answerCbQuery(msgSubscriptionStillActive(formatDateRu(expireAt)), { show_alert: true });
        await ctx.editMessageReplyMarkup(undefined).catch(() => {});
        return;
      }

      if (!SUPPORT_GROUP_ID) {
        this.paymentRequests.delete(tgId);
        this.logger.error('btn:paid: SUPPORT_GROUP_ID not set');
        await ctx.answerCbQuery('Поддержка недоступна, попробуйте позже', { show_alert: true });
        return;
      }

      const req = this.paymentRequests.get(tgId);
      if (!req) {
        await ctx.answerCbQuery().catch(() => {});
        return;
      }
      req.userUuid = user.uuid;
      req.userChatId = ctx.chat?.id;
      req.userMessageId = ctx.callbackQuery?.message?.message_id;

      const message = ctx.callbackQuery?.message;
      const text = message && 'text' in message ? message.text : null;
      if (text) {
        await ctx.editMessageText(`${text}\n\n${MSG_PAID_PENDING}`, {
          parse_mode: 'Markdown',
          link_preview_options: { is_disabled: true },
        }).catch(() => ctx.editMessageReplyMarkup(undefined).catch(() => {}));
      } else {
        await ctx.editMessageReplyMarkup(undefined).catch(() => {});
      }

      const topicId = await this.ensureSupportTopic(tgUser, user);
      const expireFormatted = expireAt ? formatDateRu(expireAt) : '—';
      const adminMsg = await this.bot.telegram.sendMessage(
        Number(SUPPORT_GROUP_ID),
        msgPaymentRequest({
          username: tgUser.username,
          telegramId: tgUser.id,
          shortUuid: user.shortUuid,
          expireFormatted,
        }),
        {
          message_thread_id: topicId,
          ...this.extendButton(tgId),
        },
      );

      req.adminChatId = Number(SUPPORT_GROUP_ID);
      req.adminMessageId = adminMsg.message_id;
      await ctx.answerCbQuery();
      this.logger.log(`btn:paid: request sent to topicId=${topicId} for tgId=${tgId} uuid=${user.uuid}`);
    } catch (err) {
      this.paymentRequests.delete(tgId);
      this.logger.error(`btn:paid failed for tgId=${tgId}`, err);
      await ctx.answerCbQuery('Не удалось отправить заявку, попробуйте ещё раз', { show_alert: true }).catch(() => {});
    }
  }

  private async handleExtend(ctx: any): Promise<void> {
    const admin = ctx.from;
    if (!admin) return;
    const tgId = ctx.match?.[1] as string | undefined;
    this.logger.log(`btn:extend from ${admin.id} (@${admin.username}) for tgId=${tgId}`);

    if (!SUPPORT_GROUP_ID || ctx.chat?.id !== Number(SUPPORT_GROUP_ID)) {
      await ctx.answerCbQuery('Недоступно', { show_alert: true });
      return;
    }
    if (!tgId) {
      await ctx.answerCbQuery(MSG_REQUEST_NOT_FOUND, { show_alert: true });
      return;
    }

    const req = this.paymentRequests.get(tgId);
    if (!req) {
      await ctx.answerCbQuery(MSG_REQUEST_NOT_FOUND, { show_alert: true });
      await ctx.editMessageReplyMarkup(undefined).catch(() => {});
      return;
    }
    if (req.status === 'approved') {
      await ctx.answerCbQuery(MSG_ALREADY_EXTENDED, { show_alert: true });
      await ctx.editMessageReplyMarkup(undefined).catch(() => {});
      return;
    }

    req.status = 'approved';
    req.approvedAt = new Date();
    req.approvedBy = admin.id.toString();

    let newExpireAt: Date;
    try {
      newExpireAt = await this.userService.extendSubscription(req.userUuid);
    } catch (err) {
      req.status = 'pending';
      delete req.approvedAt;
      delete req.approvedBy;
      this.logger.error(`btn:extend failed for tgId=${tgId} uuid=${req.userUuid}`, err);
      await ctx.answerCbQuery(MSG_EXTEND_FAILED, { show_alert: true });
      return;
    }

    const formatted = formatDateRu(newExpireAt);
    const approver = admin.username ? `@${admin.username}` : `ID ${admin.id}`;
    await ctx.answerCbQuery();
    await ctx.editMessageText(msgRequestApproved(formatted, approver)).catch(() => {});

    if (req.userChatId && req.userMessageId) {
      await this.bot.telegram
        .editMessageText(req.userChatId, req.userMessageId, undefined, msgSubscriptionExtended(formatted))
        .catch(() => {});
    }
    await this.bot.telegram.sendMessage(tgId, msgSubscriptionExtended(formatted)).catch((err) => {
      this.logger.warn(`Failed to notify user ${tgId} about extension`, err);
    });
    this.logger.log(`btn:extend: extended tgId=${tgId} uuid=${req.userUuid} until ${newExpireAt.toISOString()}`);
  }

  private registerHandlers() {
    this.bot.start((ctx) => {
      this.logger.log(`/start from ${ctx.from?.id} (@${ctx.from?.username})`);
      return ctx.reply(MSG_WELCOME, this.mainKeyboard());
    });

    this.bot.command('me', (ctx) => {
      this.logger.log(`/me from ${ctx.from?.id} (@${ctx.from?.username})`);
      return this.handleMySubscription(ctx);
    });

    this.bot.hears(BTN_MY_SUBSCRIPTION, (ctx) => {
      this.logger.log(`btn:my_subscription from ${ctx.from?.id} (@${ctx.from?.username})`);
      return this.handleMySubscription(ctx);
    });

    this.bot.command('support', async (ctx) => {
      const tgUser = ctx.from;
      if (!tgUser) return;
      this.logger.log(`/support from ${tgUser.id} (@${tgUser.username})`);
      this.supportMode.add(tgUser.id.toString());
      await ctx.reply(MSG_SUPPORT);
    });

    this.bot.hears(BTN_SUPPORT, async (ctx) => {
      const tgUser = ctx.from;
      if (!tgUser) return;
      this.logger.log(`btn:support from ${tgUser.id} (@${tgUser.username})`);
      this.supportMode.add(tgUser.id.toString());
      await ctx.reply(MSG_SUPPORT);
    });

    this.bot.command('pay_debug', async (ctx) => {
      const tgUser = ctx.from;
      this.logger.log(`/pay_debug from ${tgUser?.id} (@${tgUser?.username}), isAdmin=${this.isAdmin(tgUser?.id)}`);
      if (!tgUser || !this.isAdmin(tgUser.id)) return;

      const user = await this.userRepo.findOne({
        where: { telegramId: tgUser.id.toString() },
      });
      if (!user) {
        this.logger.warn(`/pay_debug: user not found for tgId=${tgUser.id}`);
        await ctx.reply(MSG_NOT_REGISTERED);
        return;
      }

      const payUrl = `${PAY_BASE_URL}/api/pay?userId=${user.uuid}&debug=1`;
      this.logger.log(`/pay_debug: sending pay button to ${tgUser.id}, uuid=${user.uuid}`);
      await ctx.reply(
        MSG_DEBUG_PAY,
        this.payButton(payUrl),
      );
    });

    this.bot.command('remind_me', async (ctx) => {
      this.logger.log(`/remind_me from ${ctx.from?.id} (@${ctx.from?.username}), isAdmin=${this.isAdmin(ctx.from?.id)}, ADMIN_IDS=${[...ADMIN_IDS].join(',')}`);
      if (!ctx.from || !this.isAdmin(ctx.from.id)) return;
      const count = await this.notifyExpiringUsers();
      await ctx.reply(MSG_REMIND_ME_DONE(count));
    });

    this.bot.command('remove', async (ctx) => {
      const tgUser = ctx.from;
      this.logger.log(`/remove from ${tgUser?.id} (@${tgUser?.username}), isAdmin=${this.isAdmin(tgUser?.id)}`);
      if (!tgUser || !this.isAdmin(tgUser.id)) return;

      const args = ctx.message.text.split(' ').slice(1);
      const shortUuid = args[0]?.trim();
      if (!shortUuid) {
        await ctx.reply('Использование: /remove <shortUuid>');
        return;
      }

      try {
        await this.userService.deleteUser(shortUuid);
      } catch (err) {
        this.logger.error(`Failed to delete user shortUuid=${shortUuid}`, err);
        await ctx.reply(`Ошибка: ${(err as Error).message}`);
        return;
      }

      this.logger.log(`User shortUuid=${shortUuid} deleted by admin ${tgUser.id}`);
      await ctx.reply(`Пользователь ${shortUuid} удалён.`);
    });

    this.bot.command('invite', async (ctx) => {
      const tgUser = ctx.from;
      this.logger.log(`/invite from ${tgUser?.id} (@${tgUser?.username}), isAdmin=${this.isAdmin(tgUser?.id)}`);
      if (!tgUser || !this.isAdmin(tgUser.id)) return;

      const code = await this.inviteService.createInviteCode();
      this.logger.log(`invite code created: ${code} by admin ${tgUser.id}`);
      await ctx.reply(msgInviteCreated(code), { parse_mode: 'Markdown' });
    });

    this.bot.command('news', async (ctx) => {
      const tgUser = ctx.from;
      this.logger.log(`/news from ${tgUser?.id} (@${tgUser?.username}), isAdmin=${this.isAdmin(tgUser?.id)}`);
      if (!tgUser || !this.isAdmin(tgUser.id)) return;

      const text = ctx.message.text.replace(/^\/news(?:@\w+)?\s*/i, '').trim();
      if (!text) {
        await ctx.reply(MSG_NEWS_USAGE);
        return;
      }

      const { sent, failed } = await this.broadcastNews(text);
      await ctx.reply(MSG_NEWS_DONE(sent, failed));
    });

    this.bot.action('paid', (ctx) => this.handlePaid(ctx));
    this.bot.action(/^extend:(\d+)$/, (ctx) => this.handleExtend(ctx));

    // Двусторонний мост поддержки: user→group и group→user
    this.bot.on('message', async (ctx) => {
      if (!SUPPORT_GROUP_ID) {
        this.logger.error("SUPPORT_GROUP_ID not found") 
        return;
      }
      const msg = ctx.message;
      const chat = ctx.chat;

      // Support group → User
      if (chat.id === Number(SUPPORT_GROUP_ID)) {
        if (ctx.from?.id === ctx.botInfo.id) return;
        const threadId = (msg as any).message_thread_id as number | undefined;
        if (!threadId) return;

        let user: User | null = null;
        try {
          user = await this.userRepo.findOne({ where: { supportTopicId: threadId } });
        } catch (err) {
          this.logger.error(`Failed to query user for topicId=${threadId}`, err);
          return;
        }
        if (user?.telegramId) {
          this.logger.log(`support reply: topicId=${threadId} → tgId=${user.telegramId}`);
          await this.bot.telegram.copyMessage(user.telegramId, Number(SUPPORT_GROUP_ID), msg.message_id).catch((err) => {
            this.logger.warn(`Failed to forward support reply to ${user.telegramId}`, err);
          });
          return;
        }
        for (const [tgId, topicId] of this.nonDbTopics) {
          if (topicId === threadId) {
            this.logger.log(`support reply (non-db): topicId=${threadId} → tgId=${tgId}`);
            await this.bot.telegram.copyMessage(tgId, Number(SUPPORT_GROUP_ID), msg.message_id).catch(() => {});
            return;
          }
        }
        this.logger.warn(`support reply: topicId=${threadId} not found in DB or nonDbTopics`);
        return;
      }

      // User → Support (только личка, только в режиме поддержки)
      if (chat.type !== 'private') return;
      const tgUser = ctx.from;
      if (!tgUser) return;
      if (!('text' in msg) || !msg.text) return;
      if (msg.text.startsWith('/')) return;
      if (msg.text === BTN_MY_SUBSCRIPTION || msg.text === BTN_SUPPORT) return;

      // Обработка ввода инвайт-кода
      if (this.inviteAwait.has(tgUser.id.toString())) {
        const code = msg.text.trim();
        this.logger.log(`invite code attempt from tgId=${tgUser.id}: ${code}`);

        // Сначала проверяем код — если невалидный, пользователь не создаётся
        const isValid = await this.inviteService.isCodeValid(code);
        if (!isValid) {
          this.logger.warn(`invalid invite code '${code}' from tgId=${tgUser.id}`);
          await ctx.reply(MSG_INVITE_INVALID);
          return;
        }

        let shortUuid: string;
        try {
          ({ shortUuid } = await this.userService.createUserWithSubscription(
            tgUser.id,
            tgUser.username,
          ));
        } catch (err) {
          this.logger.error(`Failed to create user for tgId=${tgUser.id} during invite`, err);
          await ctx.reply(MSG_SUBSCRIPTION_ERROR, this.mainKeyboard());
          return;
        }

        await this.inviteService.useCode(code, shortUuid);
        this.inviteAwait.delete(tgUser.id.toString());
        this.logger.log(`invite code '${code}' used by tgId=${tgUser.id}, shortUuid=${shortUuid}`);

        const subUrl = `${SUB_PANEL_URL}/${shortUuid}`;
        await ctx.reply(msgNewUser(subUrl, shortUuid), {
          parse_mode: 'Markdown',
          link_preview_options: { is_disabled: true },
        });
        return;
      }

      if (!this.supportMode.has(tgUser.id.toString())) return;

      this.logger.log(`support message from ${tgUser.id} (@${tgUser.username})`);

      const user = await this.userRepo.findOne({ where: { telegramId: tgUser.id.toString() } });
      let topicId: number;
      try {
        topicId = await this.ensureSupportTopic(tgUser, user);
      } catch (err) {
        this.logger.error(`Failed to create support topic for tgId=${tgUser.id}`, err);
        await ctx.reply('Не удалось создать обращение. Попробуй позже.');
        return;
      }

      const senderInfo = tgUser.username ? `@${tgUser.username} (${tgUser.id})` : `User ${tgUser.id}`;
      await this.bot.telegram.sendMessage(
        Number(SUPPORT_GROUP_ID),
        `${senderInfo}:\n${msg.text}`,
        { message_thread_id: topicId },
      );
      this.logger.log(`message forwarded to support group topicId=${topicId} from tgId=${tgUser.id}`);
      await ctx.reply('✅ Сообщение отправлено! Ответим как можно скорее.');
    });
  }

  private async broadcastNews(text: string): Promise<{ sent: number; failed: number }> {
    if (!this.bot) return { sent: 0, failed: 0 };

    const users = (await this.userRepo.find()).filter((u) => u.telegramId);

    this.logger.log(`broadcastNews: ${users.length} users`);

    let sent = 0;
    let failed = 0;
    for (const user of users) {
      if (!user.telegramId) continue;
      try {
        await this.bot.telegram.sendMessage(user.telegramId, text);
        sent++;
      } catch (err) {
        failed++;
        this.logger.warn(`broadcastNews: failed for tgId=${user.telegramId}`, err);
      }
    }

    this.logger.log(`broadcastNews: done, sent=${sent} failed=${failed}`);
    return { sent, failed };
  }

  @Cron('0 10 * * *')
  async notifyExpiringUsers(): Promise<number> {
    if (!this.bot) return 0;
    this.logger.log('notifyExpiringUsers: start');

    let expiring: Array<{ shortUuid: string; uuid: string }>;
    try {
      expiring = await this.userService.getUsersExpiringSoonToNotify();
    } catch (err) {
      this.logger.error('Failed to fetch expiring users', err);
      return 0;
    }

    this.logger.log(`notifyExpiringUsers: ${expiring.length} users expiring soon`);

    let count = 0;
    for (const { shortUuid, uuid } of expiring) {
      const user = await this.userRepo.findOne({ where: { shortUuid } });
      if (!user?.telegramId) {
        this.logger.warn(`notifyExpiringUsers: no telegramId for shortUuid=${shortUuid}`);
        continue;
      }

      try {
        await this.bot.telegram.sendMessage(
          user.telegramId,
          MSG_EXPIRY_NOTIFICATION,
          this.paidButton(),
        );
        this.logger.log(`notifyExpiringUsers: notified tgId=${user.telegramId} shortUuid=${shortUuid}`);
        count++;
      } catch (err) {
        this.logger.warn(`Failed to notify user ${user.telegramId}`, err);
      }
    }

    this.logger.log(`notifyExpiringUsers: done, notified ${count}/${expiring.length}`);
    return count;
  }
}
