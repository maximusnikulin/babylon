import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';

export const COOKIE_NAME = 'sub_session';

@Injectable()
export class AuthService {
  private readonly secret: string;
  private readonly ttlHours: number;

  readonly cookieName = COOKIE_NAME;

  constructor() {
    this.secret =
      process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
    this.ttlHours = parseInt(process.env.SESSION_TTL_HOURS || '24', 10);
  }

  get cookieTtlSeconds(): number {
    return this.ttlHours * 3600;
  }

  makeSessionToken(userToken: string): string {
    const expires = Math.floor(Date.now() / 1000) + this.ttlHours * 3600;
    const payload = `${userToken}:${expires}`;
    const sig = crypto
      .createHmac('sha256', this.secret)
      .update(payload)
      .digest('hex');
    return `${payload}:${sig}`;
  }

  verifySessionToken(cookie: string, userToken: string): boolean {
    try {
      // format: <userToken>:<expires>:<sig>
      const lastColon = cookie.lastIndexOf(':');
      const secondLastColon = cookie.lastIndexOf(':', lastColon - 1);
      if (lastColon < 0 || secondLastColon < 0) return false;

      const sig = cookie.slice(lastColon + 1);
      const expiresStr = cookie.slice(secondLastColon + 1, lastColon);
      const token = cookie.slice(0, secondLastColon);

      if (token !== userToken) return false;
      const expires = parseInt(expiresStr, 10);
      if (isNaN(expires) || Math.floor(Date.now() / 1000) > expires)
        return false;

      const payload = `${token}:${expires}`;
      const expectedSig = crypto
        .createHmac('sha256', this.secret)
        .update(payload)
        .digest('hex');

      if (sig.length !== expectedSig.length) return false;
      return crypto.timingSafeEqual(
        Buffer.from(sig),
        Buffer.from(expectedSig),
      );
    } catch {
      return false;
    }
  }
}
