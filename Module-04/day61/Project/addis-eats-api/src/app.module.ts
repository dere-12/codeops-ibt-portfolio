import { randomUUID } from 'node:crypto';
import { Module, MiddlewareConsumer } from '@nestjs/common';
import type { NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { TimeoutInterceptor } from './common/interceptors/timeout.interceptor';
import { RolesGuard } from './common/guards/roles.guard';
import { OrdersModule } from './orders/orders.module';
import { RestaurantsModule } from './restaurants/restaurants.module';
import { DishesModule } from './dishes/dishes.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',

        // Reuse an incoming request ID or generate one before request logging starts.
        genReqId: (req) => {
          const incomingId = req.headers['x-request-id'];

          return typeof incomingId === 'string' && incomingId.trim() !== ''
            ? incomingId
            : randomUUID();
        },

        // Bind the ID as a top-level field on request and service log records.
        customProps: (req) => ({
          requestId: (req as typeof req & { id: string }).id,
        }),

        // Redact sensitive values before any log line is written.
        redact: {
          paths: [
            'req.headers.authorization',
            "req.headers['x-api-key']",
            'req.body.password',
            'req.body.phone',
            'req.body.telebirrPhone',
            'authorization',
            'x-api-key',
            'password',
            'phone',
            'telebirrPhone',
            '*.phone',
            '*.telebirrPhone',
          ],
          censor: '[redacted]',
        },

        // Human-readable on a laptop; JSON everywhere else.
        transport:
          process.env.NODE_ENV === 'development'
            ? { target: 'pino-pretty' }
            : undefined,
      },
    }),
    OrdersModule,
    RestaurantsModule,
    DishesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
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
