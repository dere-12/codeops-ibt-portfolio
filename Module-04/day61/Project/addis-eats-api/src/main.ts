import { writeFileSync } from 'node:fs';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { RequestValidationPipe } from './common/pipes/request-validation.pipe';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  // Use Pino for NestJS system logs and existing Logger instances.
  app.useLogger(app.get(Logger));

  app.setGlobalPrefix('api');

  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  app.useGlobalPipes(new RequestValidationPipe());
  app.useGlobalFilters(new AllExceptionsFilter());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Addis Eats API')
    .setDescription(
      'Food delivery for Addis Ababa. Money is in santim; phone numbers use the TeleBirr format.',
    )
    .setVersion('1.0')
    .addTag('restaurants', 'Restaurants that accept food orders')
    .addTag('dishes', 'Dishes available on restaurant menus')
    .addTag('orders', 'Customer orders and their status')
    .addTag('system', 'Application and Day59 demonstration endpoints')
    .addApiKey({ type: 'apiKey', name: 'x-api-key', in: 'header' }, 'apiKey')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);

  // Keep the interactive documentation out of production.
  if (process.env.NODE_ENV !== 'production') {
    SwaggerModule.setup('docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
  }

  // Export the OpenAPI document without starting the HTTP server.
  if (process.env.EXPORT_OPENAPI) {
    writeFileSync('openapi.json', JSON.stringify(document, null, 2));
    await app.close();
    return;
  }

  await app.listen(process.env.PORT ?? 3000);
}

void bootstrap();
