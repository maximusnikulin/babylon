import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as crypto from 'crypto';
import { User } from '../users/user.entity';

@Injectable()
export class PasswordsService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  private findByToken(token: string): Promise<User | null> {
    return this.userRepo.findOne({
      where: [{ shortUuid: token }, { rmnwId: token }],
    });
  }

  async hasPassword(userToken: string): Promise<boolean> {
    const user = await this.findByToken(userToken);
    return user?.passwordHash != null;
  }

  async checkPassword(userToken: string, password: string): Promise<boolean> {
    const user = await this.findByToken(userToken);
    if (!user?.passwordHash) return false;
    const hash = crypto.createHash('sha256').update(password).digest('hex');
    try {
      return crypto.timingSafeEqual(
        Buffer.from(hash),
        Buffer.from(user.passwordHash),
      );
    } catch {
      return false;
    }
  }

  async setPassword(token: string): Promise<string | null> {
    const user = await this.findByToken(token);
    if (!user) return null;
    const password = crypto.randomBytes(9).toString('base64').slice(0, 12);
    const hash = crypto.createHash('sha256').update(password).digest('hex');
    user.passwordHash = hash;
    await this.userRepo.save(user);
    return password;
  }
}
