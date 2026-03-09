import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as cookieParser from 'cookie-parser';
import * as express from 'express';

async function bootstrap() {
  // Disable built-in body parser so raw request stream is available for proxying
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.use(cookieParser());
  app.use('/api', express.json());
  await app.listen(8080, '0.0.0.0');
}

bootstrap();
