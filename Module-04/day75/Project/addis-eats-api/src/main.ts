import { writeFileSync } from 'node:fs';
import { VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  const config = app.get(ConfigService);

  app.useLogger(app.get(Logger));

  app.enableShutdownHooks();

  app.use(helmet());

  app.useBodyParser('json', { limit: '1mb' });
  app.useBodyParser('urlencoded', {
    extended: true,
    limit: '1mb',
  });

  const corsOrigins = config
    .getOrThrow<string>('CORS_ORIGINS')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  app.enableCors({
    origin: corsOrigins,
    credentials: false,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86_400,
  });

  app.setGlobalPrefix('api');

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Addis Eats API')
    .setDescription(
      'Food delivery for Addis Ababa. Money is in santim; phone numbers use the TeleBirr format.',
    )
    .setVersion('1.0')
    .addTag('restaurants', 'Restaurants that accept food orders')
    .addTag('dishes', 'Dishes available on restaurant menus')
    .addTag('orders', 'Customer orders and their status')
    .addTag('auth', 'User registration and authentication')
    .addTag('system', 'Application status and health endpoints')
    .addTag(
      'support',
      'Customer support messages and asynchronous classification',
    )
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);

  if (config.get<string>('NODE_ENV') !== 'production') {
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
  }

  if (config.get<boolean>('EXPORT_OPENAPI', false)) {
    writeFileSync('openapi.json', JSON.stringify(document, null, 2));
    await app.close();
    return;
  }

  await app.listen(config.get<number>('PORT', 3000));
}

void bootstrap();
