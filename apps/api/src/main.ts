import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as cookieParser from 'cookie-parser';
import { config } from 'dotenv';

config({ path: '../../.env' });
config({ path: '.env' });

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser());
  app.enableCors();
  await app.listen(process.env.API_PORT ? Number(process.env.API_PORT) : 3000);
}

bootstrap();
