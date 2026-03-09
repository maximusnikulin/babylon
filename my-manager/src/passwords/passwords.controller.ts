import { Controller, Get, Put, Param, UseGuards, NotFoundException } from '@nestjs/common';
import { PasswordsService } from './passwords.service';
import { ApiGuard } from '../auth/api.guard';

@Controller('api/passwords')
@UseGuards(ApiGuard)
export class PasswordsController {
  constructor(private readonly passwordsService: PasswordsService) {}

  @Put(':token')
  setPassword(@Param('token') token: string) {
    const password = this.passwordsService.setPassword(token);
    return { token, password };
  }

  @Get()
  listPasswords() {
    return this.passwordsService.listPasswords();
  }

  @Get(':token')
  getPassword(@Param('token') token: string) {
    const password = this.passwordsService.getPassword(token);
    if (password === null) {
      throw new NotFoundException(`Token not found`);
    }
    return { token, password };
  }
}
