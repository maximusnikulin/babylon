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
import {
  CMD_START,
  CMD_ME,
  CMD_SUPPORT,
  CMD_REMIND_ME,
  CMD_PAY_DEBUG,
  CMD_REMOVE,
  BTN_PAY,
  BTN_MY_SUBSCRIPTION,
  BTN_SUPPORT,
  MSG_DEBUG_PAY,
  MSG_EXPIRY_NOTIFICATION,
  MSG_NOT_REGISTERED,
  MSG_SUPPORT,
  MSG_REMIND_ME_DONE,
  MSG_SUBSCRIPTION_ERROR,
  MSG_WELCOME,
  msgExpireDate,
  msgNewUser,
  msgSubscriptionPage,
} from './telegram.constants';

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
  private readonly nonDbTopics = new Map<string, number>(); // telegramId → topicId (незарегистрированные)

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly userService: UserService,
    @Inject(forwardRef(() => YookassaService))
    private readonly yookassa: YookassaService,
  ) {}

  onApplicationBootstrap() {
    if (!BOT_TOKEN) {
      this.logger.warn('TELEGRAM_BOT_TOKEN not set — bot disabled');
      return;
    }
    this.bot = new Telegraf(BOT_TOKEN);
    this.registerHandlers();
    this.registerCommands().catch((err) => this.logger.error('Failed to register commands', err));
    this.bot.launch({ dropPendingUpdates: true }).catch((err) => this.logger.error('Bot launch failed', err));
  }

  async onApplicationShutdown() {
    this.bot?.stop('SIGTERM');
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
    const adminCommands = [...publicCommands, CMD_REMIND_ME, CMD_PAY_DEBUG, CMD_REMOVE];

    await this.bot.telegram.setMyCommands(publicCommands);

    for (const id of ADMIN_IDS) {
      await this.bot.telegram.setMyCommands(
        adminCommands,
        { scope: { type: 'chat', chat_id: Number(id) } },
      );
    }
  }

  private isAdmin(telegramId: number): boolean {
    return ADMIN_IDS.has(telegramId.toString());
  }

  private payButton(payUrl: string) {
    return Markup.inlineKeyboard([Markup.button.url(BTN_PAY, payUrl)]);
  }

  private mainKeyboard() {
    return Markup.keyboard([[BTN_MY_SUBSCRIPTION, BTN_SUPPORT]]).resize();
  }

  private async handleMySubscription(ctx: any): Promise<void> {
    const tgUser = ctx.from;
    if (!tgUser) return;
    this.supportMode.delete(tgUser.id.toString());

    let user = await this.userRepo.findOne({
      where: { telegramId: tgUser.id.toString() },
    });

    if (!user) {
      let uuid: string;
      let shortUuid: string;
      try {
        ({ uuid, shortUuid } = await this.userService.createUserWithSubscription(
          tgUser.id,
          tgUser.username,
        ));
      } catch (err) {
        this.logger.error('Failed to create user', err);
        await ctx.reply(MSG_SUBSCRIPTION_ERROR, this.mainKeyboard());
        return;
      }

      const subUrl = `${SUB_PANEL_URL}/${shortUuid}`;
      const payUrl = `${PAY_BASE_URL}/api/pay?userId=${uuid}`;
      await ctx.reply(msgNewUser(subUrl, shortUuid), { parse_mode: 'Markdown', ...this.payButton(payUrl) });
      return;
    }

    const subUrl = `${SUB_PANEL_URL}/${user.shortUuid ?? user.uuid}`;
    const payUrl = `${PAY_BASE_URL}/api/pay?userId=${user.uuid}`;

    let expireText = '';
    let showPayButton = false;
    try {
      const expireAt = await this.userService.getUserExpireAt(user.uuid);
      if (expireAt) {
        const formatted = expireAt.toLocaleDateString('ru-RU', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          timeZone: 'Europe/Moscow',
        });
        expireText = msgExpireDate(formatted);
        showPayButton = this.userService.isExpiringSoonToPay(expireAt);
      }
    } catch {
      // не критично — покажем без даты
    }

    await ctx.reply(
      msgSubscriptionPage(subUrl, user.shortUuid, expireText),
      { parse_mode: 'Markdown', disable_web_page_preview: true, ...(showPayButton ? this.payButton(payUrl) : {}) },
    );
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

    this.bot.hears(BTN_MY_SUBSCRIPTION, (ctx) => this.handleMySubscription(ctx));

    this.bot.command('support', async (ctx) => {
      const tgUser = ctx.from;
      if (!tgUser) return;
      this.supportMode.add(tgUser.id.toString());
      await ctx.reply(MSG_SUPPORT);
    });

    this.bot.hears(BTN_SUPPORT, async (ctx) => {
      const tgUser = ctx.from;
      if (!tgUser) return;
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
        await ctx.reply(MSG_NOT_REGISTERED);
        return;
      }

      const payUrl = `${PAY_BASE_URL}/api/pay?userId=${user.uuid}&debug=1`;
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

    // Двусторонний мост поддержки: user→group и group→user
    this.bot.on('message', async (ctx) => {
      if (!SUPPORT_GROUP_ID) return;
      const msg = ctx.message;
      const chat = ctx.chat;

      // Support group → User
      if (chat.id === Number(SUPPORT_GROUP_ID)) {
        if (ctx.from?.id === ctx.botInfo.id) return;
        const threadId = (msg as any).message_thread_id as number | undefined;
        if (!threadId) return;

        const user = await this.userRepo.findOne({ where: { supportTopicId: threadId } });
        if (user?.telegramId) {
          await this.bot.telegram.copyMessage(user.telegramId, Number(SUPPORT_GROUP_ID), msg.message_id).catch((err) => {
            this.logger.warn(`Failed to forward support reply to ${user.telegramId}`, err);
          });
          return;
        }
        for (const [tgId, topicId] of this.nonDbTopics) {
          if (topicId === threadId) {
            await this.bot.telegram.copyMessage(tgId, Number(SUPPORT_GROUP_ID), msg.message_id).catch(() => {});
            return;
          }
        }
        return;
      }

      // User → Support (только личка, только в режиме поддержки)
      if (chat.type !== 'private') return;
      const tgUser = ctx.from;
      if (!tgUser || !this.supportMode.has(tgUser.id.toString())) return;
      if (!('text' in msg) || !msg.text) return;
      if (msg.text.startsWith('/')) return;
      if (msg.text === BTN_MY_SUBSCRIPTION || msg.text === BTN_SUPPORT) return;

      const user = await this.userRepo.findOne({ where: { telegramId: tgUser.id.toString() } });
      let topicId: number | undefined = user?.supportTopicId ?? this.nonDbTopics.get(tgUser.id.toString());

      if (!topicId) {
        try {
          const topicName = tgUser.username ? `@${tgUser.username}` : `ID ${tgUser.id}`;
          const topic = await this.bot.telegram.createForumTopic(Number(SUPPORT_GROUP_ID), topicName);
          topicId = topic.message_thread_id;
          if (user) {
            user.supportTopicId = topicId;
            await this.userRepo.save(user);
          } else {
            this.nonDbTopics.set(tgUser.id.toString(), topicId);
          }
        } catch (err) {
          this.logger.error('Failed to create support topic', err);
          await ctx.reply('Не удалось создать обращение. Попробуй позже.');
          return;
        }
      }

      const senderInfo = tgUser.username ? `@${tgUser.username} (${tgUser.id})` : `User ${tgUser.id}`;
      await this.bot.telegram.sendMessage(
        Number(SUPPORT_GROUP_ID),
        `${senderInfo}:\n${msg.text}`,
        { message_thread_id: topicId },
      );
      await ctx.reply('✅ Сообщение отправлено! Ответим как можно скорее.');
    });
  }

  @Cron('0 10 * * *')
  async notifyExpiringUsers(): Promise<number> {
    if (!this.bot) return 0;

    let expiring: Array<{ shortUuid: string; uuid: string }>;
    try {
      expiring = await this.userService.getUsersExpiringSoonToNotify();
    } catch (err) {
      this.logger.error('Failed to fetch expiring users', err);
      return 0;
    }

    let count = 0;
    for (const { shortUuid, uuid } of expiring) {
      const user = await this.userRepo.findOne({ where: { shortUuid } });
      if (!user?.telegramId) continue;

      const payUrl = `${PAY_BASE_URL}/api/pay?userId=${uuid}`;
      try {
        await this.bot.telegram.sendMessage(
          user.telegramId,
          MSG_EXPIRY_NOTIFICATION,
          { reply_markup: this.payButton(payUrl).reply_markup },
        );
        count++;
      } catch (err) {
        this.logger.warn(`Failed to notify user ${user.telegramId}`, err);
      }
    }
    return count;
  }
}
