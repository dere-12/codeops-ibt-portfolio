import { Module } from '@nestjs/common';
import { RedisMarksModule } from '../common/redis/redis-marks.module';
import { MaintenanceModule } from '../maintenance/maintenance.module';
import { NotificationsQueueModule } from '../notifications/notifications-queue.module';
import { NotificationsProcessor } from '../notifications/notifications.processor';
import { NotificationsListener } from '../notifications/notifications.listener';
import { OrdersModule } from '../orders/orders.module';
import { SupportModule } from '../support/support.module';

@Module({
  imports: [
    NotificationsQueueModule,
    RedisMarksModule,
    OrdersModule,
    SupportModule,
    MaintenanceModule,
  ],
  providers: [NotificationsProcessor, NotificationsListener],
})
export class JobsModule {}
