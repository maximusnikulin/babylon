import {
  Controller,
  Get,
  Post,
  Query,
  Body,
  Res,
  Inject,
  forwardRef,
  Logger,
  HttpCode,
  HttpException,
  HttpStatus,
  BadRequestException,
  InternalServerErrorException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Response } from 'express';
import { YookassaService } from './yookassa.service';
import { UserService } from '../users/user.service';
import { TelegramBotService } from '../telegram/telegram-bot.service';
import { User } from '../users/user.entity';

const ADMIN_TELEGRAM_ID = process.env.ADMIN_TELEGRAM_ID || '';

@Controller('api')
export class PaymentController {
  private readonly logger = new Logger(PaymentController.name);

  constructor(
    private readonly yookassa: YookassaService,
    private readonly userService: UserService,
    @Inject(forwardRef(() => TelegramBotService))
    private readonly telegram: TelegramBotService,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  private async notifyAdmin(message: string): Promise<void> {
    if (!ADMIN_TELEGRAM_ID) return;
    await this.telegram.sendMessage(ADMIN_TELEGRAM_ID, `⚠️ [webhook] ${message}`).catch(() => {});
  }

  private async notifyUser(rmnwId: string, message: string): Promise<void> {
    const user = await this.userRepo.findOne({ where: { rmnwId } }).catch(() => null);
    if (user?.telegramId) {
      await this.telegram.sendMessage(user.telegramId, message).catch(() => {});
    }
  }

  @Get('pay')
  async redirectToPay(
    @Query('userId') rmnwId: string,
    @Query('debug') debug: string,
    @Res() res: Response,
  ): Promise<void> {
    if (!rmnwId) {
      res.status(400).send('userId is required');
      return;
    }

    if (!debug) {
      const expireAt = await this.userService.getUserExpireAt(rmnwId);
      if (expireAt && !this.userService.isExpiringSoon(expireAt)) {
        res.status(403).send('Subscription is not expiring yet');
        return;
      }
    }

    try {
      const confirmUrl = await this.yookassa.createPayment(rmnwId);
      res.redirect(confirmUrl);
    } catch (err) {
      this.logger.error('Failed to create YooKassa payment', err);
      res.status(500).send('Payment creation failed');
    }
  }

  @Post('webhook/yookassa')
  @HttpCode(200)
  async handleWebhook(@Body() body: any): Promise<void> {
    if (body?.event !== 'payment.succeeded') {
      const msg = `Unexpected event: ${body?.event}`;
      await this.notifyAdmin(msg);
      throw new UnprocessableEntityException(msg);
    }

    const paymentId: string | undefined = body.object?.id;
    const rmnwId: string | undefined = body.object?.metadata?.rmnwId;

    if (!paymentId || !rmnwId) {
      const msg = 'Missing paymentId or rmnwId';
      await this.notifyAdmin(msg);
      throw new BadRequestException(msg);
    }

    const ok = await this.yookassa.verifyPayment(paymentId);
    if (!ok) {
      const msg = `Payment ${paymentId} not verified`;
      await Promise.all([
        this.notifyAdmin(msg),
        this.notifyUser(rmnwId, '❌ Не удалось подтвердить платёж. Обратитесь в поддержку.'),
      ]);
      throw new HttpException(msg, HttpStatus.PAYMENT_REQUIRED);
    }

    try {
      await this.userService.extendSubscription(rmnwId);
    } catch (err) {
      const msg = `Failed to extend subscription for ${rmnwId}: ${err instanceof Error ? err.message : err}`;
      this.logger.error(msg);
      await Promise.all([
        this.notifyAdmin(msg),
        this.notifyUser(rmnwId, '❌ Платёж прошёл, но возникла ошибка при продлении подписки. Мы разберёмся и исправим.'),
      ]);
      throw new InternalServerErrorException('Failed to extend subscription');
    }

    const user = await this.userRepo.findOne({ where: { rmnwId } });
    if (user?.telegramId) {
      await this.telegram.sendMessage(
        user.telegramId,
        '✅ Подписка оплачена! Доступ продлён на 1 месяц.',
      );
    }
  }
}
