import { Injectable, Logger } from '@nestjs/common';
import { request as undiciRequest } from 'undici';
import { randomUUID } from 'crypto';

const YOOKASSA_SHOP_ID = process.env.YOOKASSA_SHOP_ID || '';
const YOOKASSA_SECRET_KEY = process.env.YOOKASSA_SECRET_KEY || '';
const SUBSCRIPTION_PRICE = process.env.SUBSCRIPTION_PRICE || '199.00';
const BOT_RETURN_URL = process.env.BOT_RETURN_URL || '';

const YOOKASSA_API = 'https://api.yookassa.ru/v3';

@Injectable()
export class YookassaService {
  private readonly logger = new Logger(YookassaService.name);

  private get basicAuth(): string {
    return Buffer.from(`${YOOKASSA_SHOP_ID}:${YOOKASSA_SECRET_KEY}`).toString('base64');
  }

  async createPayment(rmnwId: string): Promise<string> {
    const resp = await undiciRequest(`${YOOKASSA_API}/payments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${this.basicAuth}`,
        'Idempotence-Key': randomUUID(),
      },
      body: JSON.stringify({
        amount: { value: SUBSCRIPTION_PRICE, currency: 'RUB' },
        capture: true,
        confirmation: { type: 'redirect', return_url: BOT_RETURN_URL },
        description: 'VPN подписка на 1 месяц',
        metadata: { rmnwId },
      }),
    });

    if (resp.statusCode !== 200) {
      const body = await resp.body.text();
      throw new Error(`YooKassa createPayment failed ${resp.statusCode}: ${body}`);
    }

    const json = (await resp.body.json()) as any;
    return json.confirmation.confirmation_url as string;
  }

  async verifyPayment(paymentId: string): Promise<boolean> {
    const resp = await undiciRequest(`${YOOKASSA_API}/payments/${paymentId}`, {
      method: 'GET',
      headers: {
        Authorization: `Basic ${this.basicAuth}`,
      },
    });

    if (resp.statusCode !== 200) {
      this.logger.warn(`YooKassa verifyPayment ${paymentId} returned ${resp.statusCode}`);
      return false;
    }

    const json = (await resp.body.json()) as any;
    return json.status === 'succeeded';
  }

}
