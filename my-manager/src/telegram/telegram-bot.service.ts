import {
  Injectable,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Telegraf, Markup } from 'telegraf';
import { request as undiciRequest } from 'undici';
import { User } from '../users/user.entity';
import { PasswordsService } from '../passwords/passwords.service';

const PANEL_URL = process.env.PANEL_URL || '';
const PANEL_API_TOKEN = process.env.PANEL_API_TOKEN || '';
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const SUB_PANEL_URL = process.env.SUB_PANEL_URL || '';

@Injectable()
export class TelegramBotService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(TelegramBotService.name);
  private bot: Telegraf;

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly passwordsService: PasswordsService,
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

  private registerHandlers() {
    this.bot.start((ctx) =>
      ctx.reply(
        'Привет, готов вернуться в чаты телеграмма, смотреть ютуб и вайб кодить? Тогда жми начать пользоваться',
        Markup.inlineKeyboard([
          Markup.button.callback('Начать пользоваться', 'start_using'),
        ]),
      ),
    );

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
        await ctx.reply(`Твоя подписка уже активна:\n${subUrl}`);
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
      await ctx.reply(
        `Вот твоя ссылка на подписку:\n${subUrl}${password ? `\n\nПароль: ${password}` : ''}`,
      );
    });
  }
}
