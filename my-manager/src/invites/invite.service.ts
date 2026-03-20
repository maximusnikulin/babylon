import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InviteCode } from './invite-code.entity';
import * as crypto from 'crypto';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const CODE_LENGTH = 8;

@Injectable()
export class InviteService {
  constructor(
    @InjectRepository(InviteCode)
    private readonly inviteRepo: Repository<InviteCode>,
  ) {}

  private generateCode(): string {
    let code = '';
    for (let i = 0; i < CODE_LENGTH; i++) {
      code += ALPHABET[crypto.randomInt(ALPHABET.length)];
    }
    return code;
  }

  async createInviteCode(): Promise<string> {
    let code: string;
    // Retry on collision (extremely unlikely)
    do {
      code = this.generateCode();
    } while (await this.inviteRepo.existsBy({ code }));

    const invite = this.inviteRepo.create({ code, assignedTo: null, usedAt: null });
    await this.inviteRepo.save(invite);
    return code;
  }

  /** Returns true if the code exists and has not been used yet. */
  async isCodeValid(code: string): Promise<boolean> {
    const invite = await this.inviteRepo.findOne({ where: { code } });
    return !!invite && invite.usedAt === null;
  }

  /** Marks the code as used and assigns shortUuid. Call only after isCodeValid returned true. */
  async useCode(code: string, shortUuid: string): Promise<void> {
    await this.inviteRepo.update({ code }, { assignedTo: shortUuid, usedAt: new Date() });
  }
}
