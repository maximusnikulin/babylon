import { Module, MiddlewareConsumer, NestModule, RequestMethod } from '@nestjs/common';
import { AuthService } from './auth/auth.service';
import { PasswordsService } from './passwords/passwords.service';
import { PasswordsController } from './passwords/passwords.controller';
import { ProxyMiddleware } from './proxy/proxy.middleware';

@Module({
  controllers: [PasswordsController],
  providers: [AuthService, PasswordsService, ProxyMiddleware],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(ProxyMiddleware)
      .exclude({ path: 'api/(.*)', method: RequestMethod.ALL })
      .forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}
