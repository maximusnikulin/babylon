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
import { request as undiciRequest } from 'undici';
import { User } from '../users/user.entity';
import { UserService } from '../users/user.service';
import { PasswordsService } from '../passwords/passwords.service';
import { YookassaService } from '../payment/yookassa.service';
import {
  ACTION_START_USING,
  CMD_START,
  CMD_ME,
  CMD_REMIND_ME,
  CMD_PAY_DEBUG,
  CMD_REMOVE,
  BTN_PAY,
  BTN_START,
  MSG_DEBUG_PAY,
  MSG_EXPIRY_NOTIFICATION,
  MSG_NOT_REGISTERED,
  MSG_REMIND_ME_DONE,
  MSG_SUBSCRIPTION_ERROR,
  MSG_WELCOME,
  msgExpireDate,
  msgNewUser,
  msgSubscriptionPage,
} from './telegram.constants';

const PANEL_URL = process.env.PANEL_URL || '';
const PANEL_API_TOKEN = process.env.PANEL_API_TOKEN || '';
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const SUB_PANEL_URL = process.env.SUB_PANEL_URL || '';
const PAY_BASE_URL = process.env.PAY_BASE_URL || '';
const ADMIN_IDS = new Set(
  (process.env.ADMIN_TELEGRAM_IDS || '').split(',').map((s) => s.trim()).filter(Boolean),
);

@Injectable()
export class TelegramBotService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(TelegramBotService.name);
  private bot: Telegraf;

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly userService: UserService,
    private readonly passwordsService: PasswordsService,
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
    this.bot.launch().catch((err) => this.logger.error('Bot launch failed', err));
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
    const publicCommands = [CMD_START, CMD_ME];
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

  private registerHandlers() {
    this.bot.start((ctx) => {
      this.logger.log(`/start from ${ctx.from?.id} (@${ctx.from?.username})`);
      return ctx.reply(
        MSG_WELCOME,
        Markup.inlineKeyboard([Markup.button.callback(BTN_START, ACTION_START_USING)]),
      );
    });

    this.bot.command('me', async (ctx) => {
      const tgUser = ctx.from;
      this.logger.log(`/me from ${tgUser?.id} (@${tgUser?.username})`);
      if (!tgUser) return;

      const user = await this.userRepo.findOne({
        where: { telegramId: tgUser.id.toString() },
      });
      if (!user) {
        await ctx.reply(MSG_NOT_REGISTERED);
        return;
      }

      const subUrl = `${SUB_PANEL_URL}/${user.shortUuid ?? user.rmnwId}`;
      const payUrl = `${PAY_BASE_URL}/api/pay?userId=${user.rmnwId}`;

      let expireText = '';
      let showPayButton = false;
      try {
        const expireAt = await this.userService.getUserExpireAt(user.rmnwId);
        if (expireAt) {
          const formatted = expireAt.toLocaleDateString('ru-RU', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
            timeZone: 'Europe/Moscow',
          });
          expireText = msgExpireDate(formatted);
          showPayButton = this.userService.isExpiringSoon(expireAt);
        }
      } catch {
        // не критично — покажем без даты
      }

      await ctx.reply(
        msgSubscriptionPage(subUrl, expireText),
        showPayButton ? this.payButton(payUrl) : {},
      );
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

      const payUrl = `${PAY_BASE_URL}/api/pay?userId=${user.rmnwId}&debug=1`;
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
        await ctx.reply('Использование: /remove <shortUUID>');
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

    this.bot.action(ACTION_START_USING, async (ctx) => {
      const tgUser = ctx.from;
      if (!tgUser) return;
      await ctx.answerCbQuery();

      // Check if user already exists
      const existing = await this.userRepo.findOne({
        where: { telegramId: tgUser.id.toString() },
      });
      if (existing) {
        const subUrl = `${SUB_PANEL_URL}/${existing.shortUuid ?? existing.rmnwId}`;
        const payUrl = `${PAY_BASE_URL}/api/pay?userId=${existing.rmnwId}`;

        let showPayButton = false;
        try {
          const expireAt = await this.userService.getUserExpireAt(existing.rmnwId);
          if (expireAt) {
            showPayButton = this.userService.isExpiringSoon(expireAt);
          }
        } catch {
          // не критично
        }

        await ctx.reply(
          msgSubscriptionPage(subUrl),
          showPayButton ? this.payButton(payUrl) : {},
        );
        return;
      }

      // Create user in Remnawave
      const expireAt = new Date(
        Date.now() + 7 * 24 * 60 * 60 * 1000,
      ).toISOString();
      let userUuid: string;
      let userShortUuid: string;
      try {
        const resp = await undiciRequest(`${PANEL_URL}/api/users`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${PANEL_API_TOKEN}`,
          },
          body: JSON.stringify({
            status: 'ACTIVE',
            telegramId: tgUser.id,
            username: tgUser.username ?? `user_${tgUser.id}`,
            expireAt,
            activeInternalSquads: [{ uuid: '1c86e4ed-1bad-4d3e-9c60-1e603bff5ed5' }],
          }),
        });
        if (resp.statusCode !== 201) {
          throw new Error(`Remnawave returned ${resp.statusCode}`);
        }
        const json = (await resp.body.json()) as any;
        userUuid = json.response.uuid;
        userShortUuid = json.response.shortUuid;
      } catch (err) {
        this.logger.error('Failed to create Remnawave user', err);
        await ctx.reply(MSG_SUBSCRIPTION_ERROR);
        return;
      }

      // Save user locally
      try {
        const user = this.userRepo.create({
          rmnwId: userUuid,
          shortUuid: userShortUuid,
          telegramId: tgUser.id.toString(),
        });
        await this.userRepo.save(user);
      } catch (err) {
        this.logger.error('Failed to save user locally', err);
        await ctx.reply(MSG_SUBSCRIPTION_ERROR);
        return;
      }

      // Generate and save password via PasswordsService
      const password = await this.passwordsService.setPassword(userUuid);
      if (!password) {
        this.logger.error('setPassword returned null for new user', userUuid);
      }

      const subUrl = `${SUB_PANEL_URL}/${userShortUuid}`;
      const payUrl = `${PAY_BASE_URL}/api/pay?userId=${userUuid}`;
      await ctx.reply(msgNewUser(subUrl, password), this.payButton(payUrl));
    });
  }

  @Cron('0 10 * * *')
  async notifyExpiringUsers(): Promise<number> {
    if (!this.bot) return 0;

    let expiring: Array<{ shortUuid: string; rmnwId: string }>;
    try {
      expiring = await this.userService.getUsersExpiringSoon();
    } catch (err) {
      this.logger.error('Failed to fetch expiring users', err);
      return 0;
    }

    let count = 0;
    for (const { shortUuid, rmnwId } of expiring) {
      const user = await this.userRepo.findOne({ where: { shortUuid } });
      if (!user?.telegramId) continue;

      const payUrl = `${PAY_BASE_URL}/api/pay?userId=${rmnwId}`;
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
