import { Injectable, Logger } from '@nestjs/common';
import type {
  CallHandler,
  ExecutionContext,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import type { Observable } from 'rxjs';
import { tap } from 'rxjs';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const req = context.switchToHttp().getRequest<Request>();
    const started = Date.now();
    const requestId = req.headers['x-request-id'];
    const handler = `${context.getClass().name}.${context.getHandler().name}`;

    return next.handle().pipe(
      tap({
        next: () => this.log(req, handler, requestId, started, 'ok'),
        error: (error: unknown) =>
          this.log(req, handler, requestId, started, this.getErrorName(error)),
      }),
    );
  }

  private log(
    req: Request,
    handler: string,
    requestId: string | string[] | undefined,
    started: number,
    outcome: string,
  ): void {
    const duration = Date.now() - started;

    this.logger.log(
      `${req.method} ${req.url} -> ${handler} ${outcome} ${duration}ms [${requestId}]`,
    );
  }

  private getErrorName(error: unknown): string {
    return error instanceof Error ? error.name : 'UnknownError';
  }
}
