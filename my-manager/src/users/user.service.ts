import { Injectable, Logger, forwardRef, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { request as undiciRequest } from 'undici';
import { User } from './user.entity';
import { PasswordsService } from '../passwords/passwords.service';

const PANEL_URL = process.env.PANEL_URL || '';
const PANEL_API_TOKEN = process.env.PANEL_API_TOKEN || '';

const DAY_MS = 24 * 60 * 60 * 1000;
const TRAFFIC_LIMIT_BYTES = 500 * 1024 * 1024 * 1024; // 500 GB
export const EXPIRY_BUTTON_THRESHOLD_MS = 7 * DAY_MS; // show pay button within 7 days
export const EXPIRY_NOTIFY_THRESHOLD_MS = 3 * DAY_MS; // send notifications within 3 days

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @Inject(forwardRef(() => PasswordsService))
    private readonly passwordsService: PasswordsService,
  ) {}

  isExpiringSoonToPay(expireAt: Date): boolean {
    const remaining = expireAt.getTime() - Date.now();
    return remaining > 0 && remaining <= EXPIRY_BUTTON_THRESHOLD_MS;
  }

  isExpiringOrExpired(expireAt: Date): boolean {
    return expireAt.getTime() - Date.now() <= EXPIRY_BUTTON_THRESHOLD_MS;
  }

  async getUserExpireAt(uuid: string): Promise<Date | null> {
    const resp = await undiciRequest(`${PANEL_URL}/api/users/${uuid}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${PANEL_API_TOKEN}` },
    });
    if (resp.statusCode !== 200) {
      const body = await resp.body.text();
      this.logger.warn(`getUserExpireAt: ${resp.statusCode} for uuid=${uuid}: ${body}`);
      return null;
    }
    const json = (await resp.body.json()) as any;
    const expireAt = json.response?.expireAt;
    return expireAt ? new Date(expireAt) : null;
  }

  async getUsersExpiringSoonToNotify(): Promise<Array<{ shortUuid: string; uuid: string }>> {
    const resp = await undiciRequest(`${PANEL_URL}/api/users`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${PANEL_API_TOKEN}` },
    });

    if (resp.statusCode !== 200) {
      this.logger.warn(`Failed to get users from Remnawave: ${resp.statusCode}`);
      return [];
    }

    const json = (await resp.body.json()) as any;
    const users: any[] = json.response?.users ?? json.response ?? [];

    return users
      .filter((u: any) => {
        if (!u.expireAt) return false;
        const expireAt = new Date(u.expireAt);
        const now = Date.now();
        return expireAt.getTime() > now && expireAt.getTime() - now <= EXPIRY_NOTIFY_THRESHOLD_MS;
      })
      .map((u: any) => ({ shortUuid: u.shortUuid as string, uuid: u.uuid as string }));
  }

  private async createRemnawaveUser(
    telegramId: number,
    username: string,
  ): Promise<{ uuid: string; shortUuid: string }> {
    const expireAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const resp = await undiciRequest(`${PANEL_URL}/api/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${PANEL_API_TOKEN}`,
      },
      body: JSON.stringify({
        status: 'ACTIVE',
        telegramId,
        username,
        expireAt,
        trafficLimitBytes: TRAFFIC_LIMIT_BYTES,
        lastTrafficResetAt: new Date().toISOString(),
        activeInternalSquads: ['a2704542-72f4-4ea8-82c7-f75ed90049f8'],
      }),
    });
    if (resp.statusCode !== 201) {
      const body = await resp.body.text();
      throw new Error(`Remnawave POST /api/users returned ${resp.statusCode}: ${body}`);
    }
    const json = (await resp.body.json()) as any;
    return { uuid: json.response.uuid, shortUuid: json.response.shortUuid };
  }

  async createUserWithSubscription(
    telegramId: number,
    username?: string,
  ): Promise<{ uuid: string; shortUuid: string; password: string | null }> {
    const { uuid, shortUuid } = await this.createRemnawaveUser(
      telegramId,
      username ?? `user_${telegramId}`,
    );

    this.logger.log(`Created Remnawave user uuid=${uuid} shortUuid=${shortUuid}`);

    const password = await this.passwordsService.setPassword(uuid);
    this.logger.log(`Password set for uuid=${uuid}, hasPassword=${password !== null}`);
    return { uuid, shortUuid, password };
  }

  async deleteUser(shortUuid: string): Promise<void> {
    const user = await this.userRepo.findOne({ where: { shortUuid } });
    if (!user) {
      throw new Error(`User with shortUuid=${shortUuid} not found`);
    }

    const resp = await undiciRequest(`${PANEL_URL}/api/users/${user.uuid}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${PANEL_API_TOKEN}` },
    });
    await resp.body.text();
    if (resp.statusCode !== 200 && resp.statusCode !== 204) {
      throw new Error(`Remnawave DELETE returned ${resp.statusCode}`);
    }

    this.logger.log(`Deleted user shortUuid=${shortUuid} uuid=${user.uuid}`);
  }

  async extendSubscription(uuid: string): Promise<Date> {
    const getResp = await undiciRequest(`${PANEL_URL}/api/users/${uuid}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${PANEL_API_TOKEN}` },
    });

    if (getResp.statusCode !== 200) {
      const body = await getResp.body.text();
      throw new Error(`Failed to get user ${uuid}: ${getResp.statusCode} ${body}`);
    }

    const userJson = (await getResp.body.json()) as any;
    const currentExpireAt = userJson.response?.expireAt
      ? new Date(userJson.response.expireAt)
      : new Date();

    const base = currentExpireAt > new Date() ? currentExpireAt : new Date();
    const newExpireAt = new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000);

    const patchResp = await undiciRequest(`${PANEL_URL}/api/users`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${PANEL_API_TOKEN}`,
      },
      body: JSON.stringify({
        uuid,
        expireAt: newExpireAt.toISOString(),
        trafficLimitBytes: TRAFFIC_LIMIT_BYTES,
        lastTrafficResetAt: new Date().toISOString(),
      }),
    });

    if (patchResp.statusCode !== 200) {
      const body = await patchResp.body.text();
      throw new Error(`Failed to extend subscription for ${uuid}: ${patchResp.statusCode} ${body}`);
    }

    await patchResp.body.text();

    const resetResp = await undiciRequest(`${PANEL_URL}/api/users/${uuid}/actions/reset-traffic`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${PANEL_API_TOKEN}` },
    });
    if (resetResp.statusCode !== 200) {
      const body = await resetResp.body.text();
      throw new Error(`Failed to reset traffic for ${uuid}: ${resetResp.statusCode} ${body}`);
    }
    await resetResp.body.text();

    this.logger.log(`Extended subscription for ${uuid} until ${newExpireAt.toISOString()} and reset traffic`);
    return newExpireAt;
  }
}
