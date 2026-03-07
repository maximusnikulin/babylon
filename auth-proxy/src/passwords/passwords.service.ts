import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as crypto from 'crypto';

@Injectable()
export class PasswordsService {
  private readonly passwordsFile: string;

  constructor() {
    this.passwordsFile = process.env.PASSWORDS_FILE || '/data/passwords.json';
  }

  private load(): Record<string, string> {
    try {
      if (fs.existsSync(this.passwordsFile)) {
        return JSON.parse(fs.readFileSync(this.passwordsFile, 'utf-8'));
      }
    } catch {}
    return {};
  }

  hasPassword(userToken: string): boolean {
    return userToken in this.load();
  }

  checkPassword(userToken: string, password: string): boolean {
    const passwords = this.load();
    const stored = passwords[userToken];
    if (!stored) return false;

    const hash = crypto.createHash('sha256').update(password).digest('hex');
    try {
      return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(stored));
    } catch {
      return false;
    }
  }
}
