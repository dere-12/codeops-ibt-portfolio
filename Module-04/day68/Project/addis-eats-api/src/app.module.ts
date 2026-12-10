import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { Module, MiddlewareConsumer } from '@nestjs/common';
import type { NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { BullModule } from '@nestjs/bullmq';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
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

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),

    BullModule.forRootAsync('producer', {
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: {
          host: config.get<string>('REDIS_HOST', '127.0.0.1'),
          port: Number(config.get<string>('REDIS_PORT', '6379')),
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
          port: Number(config.get<string>('REDIS_PORT', '6379')),
          maxRetriesPerRequest: null,
        },
      }),
    }),

    ScheduleModule.forRoot(),

    ServeStaticModule.forRoot({
      rootPath: resolve(process.cwd(), process.env.UPLOAD_DIR ?? 'uploads'),
      serveRoot: '/static',
    }),

    ThrottlerModule.forRoot([
      { name: 'default', ttl: 60_000, limit: 300 },
      { name: 'strict', ttl: 900_000, limit: 5 },
    ]),

    EventEmitterModule.forRoot(),

    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',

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
          process.env.NODE_ENV === 'development'
            ? { target: 'pino-pretty' }
            : undefined,
      },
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
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
