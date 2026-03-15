import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { request as undiciRequest } from 'undici';
import { User } from './user.entity';

const PANEL_URL = process.env.PANEL_URL || '';
const PANEL_API_TOKEN = process.env.PANEL_API_TOKEN || '';

export const EXPIRY_NOTIFY_THRESHOLD_MS = 24 * 60 * 60 * 1000; // 1 day

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  isExpiringSoon(expireAt: Date): boolean {
    return expireAt.getTime() - Date.now() <= EXPIRY_NOTIFY_THRESHOLD_MS;
  }

  async getUserExpireAt(rmnwId: string): Promise<Date | null> {
    const resp = await undiciRequest(`${PANEL_URL}/api/users/${rmnwId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${PANEL_API_TOKEN}` },
    });
    if (resp.statusCode !== 200) {
      await resp.body.text();
      return null;
    }
    const json = (await resp.body.json()) as any;
    const expireAt = json.response?.expireAt;
    return expireAt ? new Date(expireAt) : null;
  }

  async getUsersExpiringSoon(): Promise<Array<{ shortUuid: string; rmnwId: string }>> {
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
        return expireAt.getTime() > Date.now() && this.isExpiringSoon(expireAt);
      })
      .map((u: any) => ({ shortUuid: u.shortUuid as string, rmnwId: u.uuid as string }));
  }

  async deleteUser(shortUuid: string): Promise<void> {
    const user = await this.userRepo.findOne({ where: { shortUuid } });
    if (!user) {
      throw new Error(`User with shortUuid=${shortUuid} not found`);
    }

    const resp = await undiciRequest(`${PANEL_URL}/api/users/${user.rmnwId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${PANEL_API_TOKEN}` },
    });
    await resp.body.text();
    if (resp.statusCode !== 200 && resp.statusCode !== 204) {
      throw new Error(`Remnawave DELETE returned ${resp.statusCode}`);
    }

    await this.userRepo.remove(user);
    this.logger.log(`Deleted user shortUuid=${shortUuid} rmnwId=${user.rmnwId}`);
  }

  async extendSubscription(rmnwId: string): Promise<Date> {
    const getResp = await undiciRequest(`${PANEL_URL}/api/users/${rmnwId}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${PANEL_API_TOKEN}` },
    });

    if (getResp.statusCode !== 200) {
      const body = await getResp.body.text();
      throw new Error(`Failed to get user ${rmnwId}: ${getResp.statusCode} ${body}`);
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
      body: JSON.stringify({ uuid: rmnwId, expireAt: newExpireAt.toISOString() }),
    });

    if (patchResp.statusCode !== 200) {
      const body = await patchResp.body.text();
      throw new Error(`Failed to extend subscription for ${rmnwId}: ${patchResp.statusCode} ${body}`);
    }

    await patchResp.body.text();
    this.logger.log(`Extended subscription for ${rmnwId} until ${newExpireAt.toISOString()}`);
    return newExpireAt;
  }
}
