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
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Response } from 'express';
import { YookassaService } from './yookassa.service';
import { UserService } from '../users/user.service';
import { TelegramBotService } from '../telegram/telegram-bot.service';
import { User } from '../users/user.entity';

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

  @Get('pay')
  async redirectToPay(
    @Query('userId') rmnwId: string,
    @Res() res: Response,
  ): Promise<void> {
    if (!rmnwId) {
      res.status(400).send('userId is required');
      return;
    }

    const expireAt = await this.userService.getUserExpireAt(rmnwId);
    if (expireAt && !this.userService.isExpiringSoon(expireAt)) {
      res.status(403).send('Subscription is not expiring yet');
      return;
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
  async handleWebhook(@Body() body: any): Promise<void> {
    if (body?.event !== 'payment.succeeded') return;

    const paymentId: string | undefined = body.object?.id;
    const rmnwId: string | undefined = body.object?.metadata?.rmnwId;

    if (!paymentId || !rmnwId) {
      this.logger.warn('Webhook missing paymentId or rmnwId', body);
      return;
    }

    const ok = await this.yookassa.verifyPayment(paymentId);
    if (!ok) {
      this.logger.warn(`Payment ${paymentId} not succeeded — skipping`);
      return;
    }

    try {
      await this.userService.extendSubscription(rmnwId);
    } catch (err) {
      this.logger.error(`Failed to extend subscription for ${rmnwId}`, err);
      return;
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
