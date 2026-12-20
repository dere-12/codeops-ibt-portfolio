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
          orderId: event.orderId,
          ...(event.reqId ? { reqId: event.reqId } : {}),
        },
        {
          jobId: `order-confirmed-${event.orderId}`,
        },
      );

      this.logger.info(
        {
          ...(event.reqId ? { reqId: event.reqId } : {}),
          orderId: event.orderId,
          jobId: job.id,
          jobName: ORDER_CONFIRMED_JOB,
        },
        'order confirmation job queued',
      );
    } catch (error) {
      this.logger.warn(
        {
          ...(event.reqId ? { reqId: event.reqId } : {}),
          orderId: event.orderId,
          errorName: error instanceof Error ? error.name : 'UnknownError',
        },
        'Order confirmation queue unavailable; using direct email fallback',
      );

      const order = this.ordersService.findOne(event.orderId);
      await this.notificationsService.orderPlaced(order, event.reqId);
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
          errorName: error instanceof Error ? error.name : 'UnknownError',
        },
        'Could not enqueue order status notification',
      );
    }
  }
}
