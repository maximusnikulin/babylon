import { Module, MiddlewareConsumer, NestModule, RequestMethod } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthService } from './auth/auth.service';
import { PasswordsService } from './passwords/passwords.service';
import { PasswordsController } from './passwords/passwords.controller';
import { ProxyMiddleware } from './proxy/proxy.middleware';
import { TelegramBotService } from './telegram/telegram-bot.service';
import { YookassaService } from './payment/yookassa.service';
import { PaymentController } from './payment/payment.controller';
import { User } from './users/user.entity';
import { UserService } from './users/user.service';
import { InviteCode } from './invites/invite-code.entity';
import { InviteService } from './invites/invite.service';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.DB_HOST || 'remnawave-db',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      username: process.env.POSTGRES_USER || 'postgres',
      password: process.env.POSTGRES_PASSWORD || '',
      database: process.env.POSTGRES_DB || 'postgres',
      entities: [User, InviteCode],
      migrations: ['dist/migrations/*.js'],
      synchronize: false,
      migrationsRun: true,
      logging: ['error', 'migration'],
    }),
    TypeOrmModule.forFeature([User, InviteCode]),
  ],
  controllers: [PasswordsController, PaymentController],
  providers: [AuthService, PasswordsService, ProxyMiddleware, TelegramBotService, YookassaService, UserService, InviteService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      // .apply(ProxyMiddleware)
      // .exclude({ path: 'api/(.*)', method: RequestMethod.ALL })
      // .forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}
