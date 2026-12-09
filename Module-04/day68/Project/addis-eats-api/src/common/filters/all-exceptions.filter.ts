import { Catch, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common';
import type { Request, Response } from 'express';
import { DishNotOnMenuError } from '../../dishes/dish.errors';
import {
  InvalidTransitionError,
  PaymentDeclinedError,
} from '../../orders/order.errors';
import { RestaurantClosedError } from '../../restaurants/restaurant.errors';
import { ResourceNotFoundError } from '../errors/resource-not-found.error';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();

    const { status, message } = this.translate(exception);

    if (status === HttpStatus.TOO_MANY_REQUESTS) {
      const retryAfter =
        response.getHeader('Retry-After') ??
        response.getHeader('Retry-After-strict');

      if (retryAfter !== undefined) {
        response.setHeader('Retry-After', retryAfter);
      }
    }

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(exception);
    }

    response.status(status).json({
      statusCode: status,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
      requestId: request.headers['x-request-id'] ?? null,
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
