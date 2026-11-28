import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import * as cookieParser from 'cookie-parser';
import { config } from 'dotenv';

config({ path: '../../.env' });
config({ path: '.env' });

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser());
  const webPort = process.env.WEB_PORT || '5173';
  app.enableCors({
    origin: [`http://localhost:${webPort}`, `http://127.0.0.1:${webPort}`],
  });
  await app.listen(
    process.env.API_PORT ? Number(process.env.API_PORT) : 3000,
    '127.0.0.1',
  );
}

bootstrap();
