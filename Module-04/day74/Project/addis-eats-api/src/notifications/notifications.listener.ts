import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { OnEvent } from '@nestjs/event-emitter';
import type { Queue } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { OrdersService } from '../orders/orders.service';
import {
  ORDER_CONFIRMED_EVENT,
  ORDER_STATUS_CHANGED_EVENT,
} from '../shared/events';
import type { OrderConfirmedEvent, OrderStatusEvent } from '../shared/events';
import { NotificationsService } from './notifications.service';
import {
  NOTIFICATIONS_QUEUE,
  ORDER_CONFIRMED_JOB,
  ORDER_STATUS_CHANGED_JOB,
} from './notifications.constants';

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

@Injectable()
export class NotificationsListener {
  constructor(
    @InjectQueue(NOTIFICATIONS_QUEUE)
    private readonly queue: Queue,
    private readonly logger: PinoLogger,
    private readonly ordersService: OrdersService,
    private readonly notificationsService: NotificationsService,
  ) {
    this.logger.setContext(NotificationsListener.name);
  }

  @OnEvent(ORDER_CONFIRMED_EVENT)
  async enqueueOrderConfirmation(event: OrderConfirmedEvent): Promise<void> {
    try {
      const job = await this.queue.add(
        ORDER_CONFIRMED_JOB,
        {
          eventId: event.eventId,
          orderId: event.orderId,
          ...(event.reqId ? { reqId: event.reqId } : {}),
        },
        {
          jobId: `order-confirmed-${event.eventId}`,
        },
      );

      this.logger.info(
        {
          ...(event.reqId ? { reqId: event.reqId } : {}),
          eventId: event.eventId,
          orderId: event.orderId,
          jobId: job.id,
          job: ORDER_CONFIRMED_JOB,
        },
        'order confirmation job queued',
      );
    } catch (error) {
      this.logger.warn(
        {
          ...(event.reqId ? { reqId: event.reqId } : {}),
          eventId: event.eventId,
          orderId: event.orderId,
          error: safeErrorDetails(error),
        },
        'Order confirmation queue unavailable; using direct email fallback',
      );

      try {
        const order = this.ordersService.findOne(event.orderId);
        await this.notificationsService.orderPlaced(order, event.eventId);
      } catch (fallbackError) {
        this.logger.error(
          {
            ...(event.reqId ? { reqId: event.reqId } : {}),
            eventId: event.eventId,
            orderId: event.orderId,
            error: safeErrorDetails(fallbackError),
          },
          'Order confirmation fallback failed',
        );
      }
    }
  }

  @OnEvent(ORDER_STATUS_CHANGED_EVENT)
  async enqueueOrderStatusNotification(event: OrderStatusEvent): Promise<void> {
    try {
      const eventKey = event.at.replace(/[^a-zA-Z0-9_-]/g, '-');

      await this.queue.add(
        ORDER_STATUS_CHANGED_JOB,
        {
          orderId: event.orderId,
          customerId: event.customerId,
          to: event.to,
          at: event.at,
        },
        {
          jobId: `order-status-${event.orderId}-${event.to}-${eventKey}`,
        },
      );
    } catch (error) {
      this.logger.error(
        {
          orderId: event.orderId,
          status: event.to,
          error: safeErrorDetails(error),
        },
        'Could not enqueue order status notification',
      );
    }
  }
}
