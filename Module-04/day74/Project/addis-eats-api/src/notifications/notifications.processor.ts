import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import type { Job } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { RedisMarksService } from '../common/redis/redis-marks.service';
import { MaintenanceService } from '../maintenance/maintenance.service';
import { OrdersService } from '../orders/orders.service';
import { SupportService } from '../support/support.service';
import { NotificationsService } from './notifications.service';
import type { OrderStatus } from '../orders/order.types';
import {
  NOTIFICATIONS_QUEUE,
  ORPHAN_SWEEP_JOB,
  ORDER_CONFIRMED_JOB,
  ORDER_STATUS_CHANGED_JOB,
  SUPPORT_TRIAGE_JOB,
} from './notifications.constants';

@Processor(
  { name: NOTIFICATIONS_QUEUE, configKey: 'producer' },
  { concurrency: 1 },
)
export class NotificationsProcessor extends WorkerHost {
  constructor(
    private readonly ordersService: OrdersService,
    private readonly notificationsService: NotificationsService,
    private readonly supportService: SupportService,
    private readonly maintenanceService: MaintenanceService,
    private readonly marks: RedisMarksService,
    private readonly logger: PinoLogger,
  ) {
    super();
    this.logger.setContext(NotificationsProcessor.name);
  }

  async process(job: Job): Promise<void> {
    switch (job.name) {
      case ORDER_CONFIRMED_JOB: {
        const { orderId } = job.data as { orderId: number };
        const reqId =
          typeof job.data?.reqId === 'string' ? job.data.reqId : undefined;

        const markKey = `sent:order-confirmed:${orderId}`;

        if (await this.marks.has(markKey)) {
          this.logger.info(
            { ...(reqId ? { reqId } : {}), orderId, jobId: job.id },
            'Duplicate order confirmation skipped; it was already sent',
          );
          return;
        }

        const order = this.ordersService.findOne(orderId);

        await this.notificationsService.sendOrderConfirmation(order);
        await this.marks.markSent(markKey);

        this.logger.info(
          { ...(reqId ? { reqId } : {}), orderId, jobId: job.id },
          'Order confirmation email sent by queue worker',
        );
        return;
      }

      case ORDER_STATUS_CHANGED_JOB: {
        const { orderId, customerId, to, at } = job.data as {
          orderId: number;
          customerId: number;
          to: OrderStatus;
          at: string;
        };

        const order = this.ordersService.findOne(orderId);

        if (order.customerId !== customerId) {
          this.logger.warn(
            {
              orderId,
              eventCustomerId: customerId,
              currentCustomerId: order.customerId,
              jobId: job.id,
            },
            'Skipped order status notification because the order owner no longer matches the event',
          );
          return;
        }

        const markKey = `sent:order-status:${orderId}:${customerId}:${to}:${at}`;

        if (await this.marks.has(markKey)) {
          this.logger.info(
            { orderId, status: to, jobId: job.id },
            'Duplicate order status notification skipped; it was already sent',
          );
          return;
        }

        await this.notificationsService.sendOrderStatusUpdate(order, to);
        await this.marks.markSent(markKey);

        this.logger.info(
          { orderId, status: to, jobId: job.id },
          'Order status notification sent by queue worker',
        );
        return;
      }

      case SUPPORT_TRIAGE_JOB: {
        const { supportMessageId } = job.data as {
          supportMessageId: string;
        };

        await this.supportService.classifyMessage(supportMessageId);
        return;
      }

      case ORPHAN_SWEEP_JOB: {
        await this.maintenanceService.sweepOrphans();
        return;
      }

      default:
        throw new Error(`Unknown notifications job: ${job.name}`);
    }
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job): void {
    const durationMs =
      job.processedOn !== undefined && job.finishedOn !== undefined
        ? job.finishedOn - job.processedOn
        : undefined;

    this.logger.info(
      {
        jobName: job.name,
        jobId: job.id,
        attemptsMade: job.attemptsMade,
        durationMs,
        ...(typeof job.data?.reqId === 'string'
          ? { reqId: job.data.reqId }
          : {}),
      },
      'Background job completed',
    );
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job | undefined, error: Error): void {
    this.logger.error(
      {
        jobName: job?.name,
        jobId: job?.id,
        attemptsMade: job?.attemptsMade,
        ...(typeof job?.data?.reqId === 'string'
          ? { reqId: job.data.reqId }
          : {}),
        errorName: error.name,
      },
      'Background job attempt failed',
    );
  }
}
