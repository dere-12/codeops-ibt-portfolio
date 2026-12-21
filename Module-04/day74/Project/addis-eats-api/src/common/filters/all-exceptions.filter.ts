import { Catch, HttpException, HttpStatus } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { Request, Response } from 'express';
import { PinoLogger } from 'nestjs-pino';
import { DishNotOnMenuError } from '../../dishes/dish.errors';
import {
  InvalidTransitionError,
  PaymentDeclinedError,
} from '../../orders/order.errors';
import { RestaurantClosedError } from '../../restaurants/restaurant.errors';
import { ResourceNotFoundError } from '../errors/resource-not-found.error';

type RequestWithId = Request & {
  id?: string | number;
};

function sanitizeLogText(value: string): string {
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/eyJ[^\s"'`]+/g, '[redacted-token]')
    .replace(/\+251[0-9]*/g, '[redacted-phone]')
    .replace(/\b09[0-9]{8}\b/g, '[redacted-phone]');
}

function safeErrorDetails(error: unknown, depth = 0): Record<string, unknown> {
  if (depth >= 4) {
    return { type: 'CauseDepthLimit' };
  }

  if (!(error instanceof Error)) {
    return {
      type: 'NonErrorThrown',
      message: sanitizeLogText(String(error)),
    };
  }

  const cause = (error as Error & { cause?: unknown }).cause;

  return {
    type: error.name,
    message: sanitizeLogText(error.message),
    ...(error.stack ? { stack: sanitizeLogText(error.stack) } : {}),
    ...(cause !== undefined
      ? { cause: safeErrorDetails(cause, depth + 1) }
      : {}),
  };
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(AllExceptionsFilter.name);
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<RequestWithId>();

    const { status, message } = this.translate(exception);
    const headerRequestId = request.headers['x-request-id'];

    const reqId =
      request.id?.toString() ??
      (typeof headerRequestId === 'string' ? headerRequestId : undefined);

    if (status === HttpStatus.TOO_MANY_REQUESTS) {
      const retryAfter =
        response.getHeader('Retry-After') ??
        response.getHeader('Retry-After-strict');

      if (retryAfter !== undefined) {
        response.setHeader('Retry-After', retryAfter);
      }
    }

    const logContext = {
      ...(reqId ? { reqId } : {}),
      statusCode: status,
      method: request.method,
      path: request.url,
      error: safeErrorDetails(exception),
    };

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(logContext, 'HTTP request failed');
    } else {
      this.logger.warn(logContext, 'HTTP request rejected');
    }

    response.status(status).json({
      statusCode: status,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
      requestId: reqId ?? null,
    });
  }

  private translate(exception: unknown): {
    status: number;
    message: unknown;
  } {
    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      const status = exception.getStatus();

      return {
        status,
        message:
          status === HttpStatus.TOO_MANY_REQUESTS
            ? 'Too many requests'
            : typeof body === 'object' && body !== null && 'message' in body
              ? (body as { message: unknown }).message
              : exception.message,
      };
    }

    if (exception instanceof Error && exception.name === 'MulterError') {
      const code = (exception as Error & { code?: string }).code;

      if (code === 'LIMIT_FILE_SIZE') {
        return {
          status: HttpStatus.PAYLOAD_TOO_LARGE,
          message: 'The uploaded file exceeds the 2 MB limit',
        };
      }

      return {
        status: HttpStatus.BAD_REQUEST,
        message:
          code === 'LIMIT_UNEXPECTED_FILE'
            ? "Unexpected file field. Use the 'file' field."
            : 'Invalid file upload',
      };
    }

    if (exception instanceof ResourceNotFoundError) {
      return {
        status: HttpStatus.NOT_FOUND,
        message: exception.message,
      };
    }

    if (
      exception instanceof RestaurantClosedError ||
      exception instanceof InvalidTransitionError
    ) {
      return {
        status: HttpStatus.CONFLICT,
        message: exception.message,
      };
    }

    if (exception instanceof DishNotOnMenuError) {
      return {
        status: HttpStatus.UNPROCESSABLE_ENTITY,
        message: exception.message,
      };
    }

    if (exception instanceof PaymentDeclinedError) {
      return {
        status: HttpStatus.PAYMENT_REQUIRED,
        message: exception.message,
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    };
  }
}
