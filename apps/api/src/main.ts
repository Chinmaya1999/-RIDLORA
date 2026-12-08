import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { loadEnv } from './env';

async function bootstrap() {
  const env = loadEnv();
  // rawBody is needed to verify webhook signatures.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { rawBody: true });
  app.useBodyParser('raw', { type: ['image/png', 'image/jpeg'], limit: '12mb' });
  // One trusted hop: the web server or load balancer in front of the API.
  app.set('trust proxy', 1);
  app.use(helmet());
  app.enableCors({ origin: env.CORS_ORIGINS, credentials: true });
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();
  await app.listen(env.API_PORT);
}

void bootstrap();
