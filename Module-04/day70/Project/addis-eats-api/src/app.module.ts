import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { Module, MiddlewareConsumer } from '@nestjs/common';
import type { NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { BullModule } from '@nestjs/bullmq';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import * as Joi from 'joi';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TimeoutInterceptor } from './common/interceptors/timeout.interceptor';
import { RolesGuard } from './common/guards/roles.guard';
import { AuthModule } from './auth/auth.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { OrdersModule } from './orders/orders.module';
import { RestaurantsModule } from './restaurants/restaurants.module';
import { DishesModule } from './dishes/dishes.module';
import { SupportModule } from './support/support.module';
import { JobsModule } from './jobs/jobs.module';
import { BlockController } from './block.controller';
import { EventLoopMonitorService } from './common/monitoring/event-loop-monitor.service';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { RequestValidationPipe } from './common/pipes/request-validation.pipe';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: Joi.object({
        NODE_ENV: Joi.string()
          .valid('development', 'production', 'test')
          .default('development'),
        PORT: Joi.number().port().default(3000),
        LOG_LEVEL: Joi.string()
          .valid('trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent')
          .default('info'),
        JWT_ACCESS_SECRET: Joi.string().min(32).required(),
        JWT_REFRESH_SECRET: Joi.string()
          .min(32)
          .invalid(Joi.ref('JWT_ACCESS_SECRET'))
          .required(),
        REDIS_HOST: Joi.string().min(1).default('127.0.0.1'),
        REDIS_PORT: Joi.number().port().default(6379),
        CORS_ORIGINS: Joi.string().min(1).required(),
        UPLOAD_DIR: Joi.string().min(1).default('./uploads'),
        APP_URL: Joi.string().uri().required(),
        SMTP_HOST: Joi.when('NODE_ENV', {
          is: 'production',
          then: Joi.string().min(1).required(),
          otherwise: Joi.string().allow('').optional(),
        }),
        SMTP_PORT: Joi.number().port().default(465),
        SMTP_USER: Joi.when('NODE_ENV', {
          is: 'production',
          then: Joi.string().min(1).required(),
          otherwise: Joi.string().allow('').optional(),
        }),
        SMTP_PASS: Joi.when('NODE_ENV', {
          is: 'production',
          then: Joi.string().min(1).required(),
          otherwise: Joi.string().allow('').optional(),
        }),
        MAIL_FROM: Joi.when('NODE_ENV', {
          is: 'production',
          then: Joi.string().min(1).required(),
          otherwise: Joi.string().allow('').optional(),
        }),
        OPENAI_API_KEY: Joi.string().allow('').optional(),
        OPENAI_MODEL: Joi.string().min(1).default('gpt-4o-mini'),
        EXPORT_OPENAPI: Joi.boolean()
          .truthy('true')
          .falsy('false', '')
          .default(false),
      }),
      validationOptions: {
        libraryOptions: {
          abortEarly: false,
          allowUnknown: true,
        },
      },
    }),

    BullModule.forRootAsync('producer', {
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('REDIS_HOST', '127.0.0.1'),
          port: config.get<number>('REDIS_PORT', 6379),
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
        },
      }),
    }),

    BullModule.forRootAsync('worker', {
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('REDIS_HOST', '127.0.0.1'),
          port: config.get<number>('REDIS_PORT', 6379),
          maxRetriesPerRequest: null,
        },
      }),
    }),

    ScheduleModule.forRoot(),

    ServeStaticModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          rootPath: resolve(
            process.cwd(),
            config.getOrThrow<string>('UPLOAD_DIR'),
          ),
          serveRoot: '/static',
        },
      ],
    }),

    ThrottlerModule.forRoot([
      { name: 'default', ttl: 60_000, limit: 300 },
      { name: 'strict', ttl: 900_000, limit: 5 },
    ]),

    EventEmitterModule.forRoot(),

    LoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        pinoHttp: {
          level: config.get<string>('LOG_LEVEL', 'info'),

          genReqId: (req) => {
            const incomingId = req.headers['x-request-id'];

            return typeof incomingId === 'string' && incomingId.trim() !== ''
              ? incomingId
              : randomUUID();
          },

          customProps: (req) => ({
            requestId: (req as typeof req & { id: string }).id,
          }),

          redact: {
            paths: [
              'req.headers.authorization',
              'req.headers.cookie',
              'req.body.password',
              'req.body.accessToken',
              'req.body.passwordHash',
              'req.body.refreshHash',
              'req.body.refreshToken',
              'req.body.phone',
              'req.body.telebirrPhone',
              'authorization',
              'cookie',
              'accessToken',
              'password',
              'refreshToken',
              'passwordHash',
              'refreshHash',
              'phone',
              'telebirrPhone',
              '*.phone',
              '*.telebirrPhone',
            ],
            censor: '[redacted]',
          },

          transport:
            config.get<string>('NODE_ENV') === 'development'
              ? { target: 'pino-pretty' }
              : undefined,
        },
      }),
    }),

    OrdersModule,
    RestaurantsModule,
    DishesModule,
    AuthModule,
    SupportModule,
    JobsModule,
  ],

  controllers: [AppController, BlockController],

  providers: [
    AppService,
    EventLoopMonitorService,

    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },

    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_INTERCEPTOR, useClass: TimeoutInterceptor },

    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_PIPE, useClass: RequestValidationPipe },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
