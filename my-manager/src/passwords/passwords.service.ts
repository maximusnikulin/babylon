import { Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as crypto from 'crypto';

@Injectable()
export class PasswordsService {
  private readonly passwordsFile: string;
  private readonly plaintextFile: string;

  constructor() {
    this.passwordsFile = process.env.PASSWORDS_FILE || '/data/passwords.json';
    this.plaintextFile = process.env.PLAINTEXT_FILE || '/data/passwords_plain.json';
  }

  private load(): Record<string, string> {
    try {
      if (fs.existsSync(this.passwordsFile)) {
        return JSON.parse(fs.readFileSync(this.passwordsFile, 'utf-8'));
      }
    } catch {}
    return {};
  }

  private loadPlaintext(): Record<string, string> {
    try {
      if (fs.existsSync(this.plaintextFile)) {
        return JSON.parse(fs.readFileSync(this.plaintextFile, 'utf-8'));
      }
    } catch {}
    return {};
  }

  private save(data: Record<string, string>): void {
    fs.writeFileSync(this.passwordsFile, JSON.stringify(data, null, 2), 'utf-8');
  }

  private savePlaintext(data: Record<string, string>): void {
    fs.writeFileSync(this.plaintextFile, JSON.stringify(data, null, 2), 'utf-8');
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

  setPassword(token: string): string {
    const password = crypto.randomBytes(9).toString('base64').slice(0, 12);
    const hash = crypto.createHash('sha256').update(password).digest('hex');

    const hashes = this.load();
    hashes[token] = hash;
    this.save(hashes);

    const plain = this.loadPlaintext();
    plain[token] = password;
    this.savePlaintext(plain);

    return password;
  }

  listPasswords(): Array<{ token: string; password: string }> {
    const plain = this.loadPlaintext();
    return Object.entries(plain).map(([token, password]) => ({ token, password }));
  }

  getPassword(token: string): string | null {
    const plain = this.loadPlaintext();
    return plain[token] ?? null;
  }
}
