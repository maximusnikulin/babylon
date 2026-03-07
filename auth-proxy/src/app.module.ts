import { Module, MiddlewareConsumer, NestModule, RequestMethod } from '@nestjs/common';
import { AuthService } from './auth/auth.service';
import { PasswordsService } from './passwords/passwords.service';
import { ProxyMiddleware } from './proxy/proxy.middleware';

@Module({
  providers: [AuthService, PasswordsService, ProxyMiddleware],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(ProxyMiddleware)
      .forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}
