import { Controller, Put, Param, UseGuards, NotFoundException } from '@nestjs/common';
import { PasswordsService } from './passwords.service';
import { ApiGuard } from '../auth/api.guard';

@Controller('api/passwords')
@UseGuards(ApiGuard)
export class PasswordsController {
  constructor(private readonly passwordsService: PasswordsService) {}

  @Put(':token')
  async setPassword(@Param('token') token: string) {
    const password = await this.passwordsService.setPassword(token);
    if (password === null) {
      throw new NotFoundException(`User not found`);
    }
    return { token, password };
  }
}
