import { HttpException, Injectable } from '@nestjs/common';
import type {
  CallHandler,
  ExecutionContext,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { PinoLogger } from 'nestjs-pino';
import type { Observable } from 'rxjs';
import { tap } from 'rxjs';

type RequestWithLogContext = Request & {
  id?: string | number;
  user?: { id?: number };
};

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(LoggingInterceptor.name);
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<RequestWithLogContext>();
    const response = http.getResponse<Response>();
    const startedAt = Date.now();

    const headerId = request.headers['x-request-id'];
    const reqId =
      request.id?.toString() ??
      (typeof headerId === 'string' ? headerId : undefined);

    this.logger.info(
      {
        ...(reqId ? { reqId } : {}),
        method: request.method,
        url: request.path,
        ...(request.user?.id !== undefined ? { userId: request.user.id } : {}),
      },
      'http request received',
    );

    response.once('finish', () => {
      this.logger.info(
        {
          ...(reqId ? { reqId } : {}),
          statusCode: response.statusCode,
          durationMs: Date.now() - startedAt,
        },
        'http response sent',
      );
    });

    return next.handle().pipe(
      tap({
        error: (error: unknown) => {
          this.logger.warn(
            {
              ...(reqId ? { reqId } : {}),
              statusCode:
                error instanceof HttpException ? error.getStatus() : 500,
              durationMs: Date.now() - startedAt,
              errorName: error instanceof Error ? error.name : 'UnknownError',
            },
            'http request failed',
          );
        },
      }),
    );
  }
}
