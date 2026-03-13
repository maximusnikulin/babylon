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

const PANEL_URL = process.env.PANEL_URL || '';
const PANEL_API_TOKEN = process.env.PANEL_API_TOKEN || '';
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const SUB_PANEL_URL = process.env.SUB_PANEL_URL || '';
const PAY_BASE_URL = process.env.PAY_BASE_URL || '';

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
    this.bot.launch().catch((err) => this.logger.error('Bot launch failed', err));
  }

  async onApplicationShutdown() {
    this.bot?.stop('SIGTERM');
  }

  async sendMessage(chatId: string, text: string): Promise<void> {
    await this.bot?.telegram.sendMessage(chatId, text);
  }

  private registerHandlers() {
    this.bot.start((ctx) =>
      ctx.reply(
        'Привет, готов вернуться в чаты телеграмма, смотреть ютуб и вайб кодить? Тогда жми начать пользоваться',
        Markup.inlineKeyboard([
          Markup.button.callback('Начать пользоваться', 'start_using'),
        ]),
      ),
    );

    this.bot.command('me', async (ctx) => {
      const tgUser = ctx.from;
      if (!tgUser) return;

      const user = await this.userRepo.findOne({
        where: { telegramId: tgUser.id.toString() },
      });
      if (!user) {
        await ctx.reply('Ты ещё не зарегистрирован. Нажми /start, чтобы начать.');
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
          expireText = `\nПодписка действует до: ${formatted}`;
          showPayButton = this.userService.isExpiringSoon(expireAt);
        }
      } catch {
        // не критично — покажем без даты
      }

      await ctx.reply(
        `Твоя страница подписки:\n${subUrl}${expireText}`,
        showPayButton
          ? Markup.inlineKeyboard([Markup.button.url('💳 Оплатить подписку (1 мес.)', payUrl)])
          : {},
      );
    });

    this.bot.command('pay_debug', async (ctx) => {
      const tgUser = ctx.from;
      if (!tgUser) return;

      const user = await this.userRepo.findOne({
        where: { telegramId: tgUser.id.toString() },
      });
      if (!user) {
        await ctx.reply('Ты ещё не зарегистрирован. Нажми /start, чтобы начать.');
        return;
      }

      const payUrl = `${PAY_BASE_URL}/api/pay?userId=${user.rmnwId}&debug=1`;
      await ctx.reply(
        '[DEBUG] Кнопка оплаты без проверки подписки (/pay_debug):',
        Markup.inlineKeyboard([Markup.button.url('💳 Оплатить подписку (1 мес.)', payUrl)]),
      );
    });

    this.bot.action('start_using', async (ctx) => {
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
          `Твоя подписка уже активна:\n${subUrl}`,
          showPayButton
            ? Markup.inlineKeyboard([Markup.button.url('💳 Оплатить подписку (1 мес.)', payUrl)])
            : {},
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
        await ctx.reply(
          'Произошла ошибка при создании подписки. Попробуй позже.',
        );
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
        await ctx.reply(
          'Произошла ошибка при создании подписки. Попробуй позже.',
        );
        return;
      }

      // Generate and save password via PasswordsService
      const password = await this.passwordsService.setPassword(userUuid);
      if (!password) {
        this.logger.error('setPassword returned null for new user', userUuid);
      }

      const subUrl = `${SUB_PANEL_URL}/${userShortUuid}`;
      const payUrl = `${PAY_BASE_URL}/api/pay?userId=${userUuid}`;
      await ctx.reply(
        `Вот твоя ссылка на подписку:\n${subUrl}${password ? `\n\nПароль: ${password}` : ''}\n\nПробный период — 7 дней. После окончания оплати подписку, чтобы продолжить пользоваться.`,
        Markup.inlineKeyboard([
          Markup.button.url('💳 Оплатить подписку (1 мес.)', payUrl),
        ]),
      );
    });
  }

  @Cron('0 10 * * *')
  async notifyExpiringUsers(): Promise<void> {
    if (!this.bot) return;

    let expiring: Array<{ shortUuid: string; rmnwId: string }>;
    try {
      expiring = await this.userService.getUsersExpiringSoon();
    } catch (err) {
      this.logger.error('Failed to fetch expiring users', err);
      return;
    }

    for (const { shortUuid, rmnwId } of expiring) {
      const user = await this.userRepo.findOne({ where: { shortUuid } });
      if (!user?.telegramId) continue;

      const payUrl = `${PAY_BASE_URL}/api/pay?userId=${rmnwId}`;
      try {
        await this.bot.telegram.sendMessage(
          user.telegramId,
          '⏳ Твоя подписка истекает завтра!\nОплати, чтобы не потерять доступ.',
          {
            reply_markup: Markup.inlineKeyboard([
              Markup.button.url('💳 Продлить', payUrl),
            ]).reply_markup,
          },
        );
      } catch (err) {
        this.logger.warn(`Failed to notify user ${user.telegramId}`, err);
      }
    }
  }
}
