import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { OnEvent } from '@nestjs/event-emitter';
import type { Queue } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { ORDER_STATUS_CHANGED_EVENT } from '../shared/events';
import type { OrderStatusEvent } from '../shared/events';
import {
  NOTIFICATIONS_QUEUE,
  ORDER_STATUS_CHANGED_JOB,
} from './notifications.constants';

@Injectable()
export class NotificationsListener {
  constructor(
    @InjectQueue(NOTIFICATIONS_QUEUE)
    private readonly queue: Queue,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(NotificationsListener.name);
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
        { orderId: event.orderId, to: event.to, err: error },
        'Could not enqueue order status notification',
      );
    }
  }
}
