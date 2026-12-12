import { Module } from '@nestjs/common';
import { StorageModule } from '../common/storage/storage.module';
import { DishesModule } from '../dishes/dishes.module';
import { NotificationsQueueModule } from '../notifications/notifications-queue.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { MaintenanceService } from './maintenance.service';

@Module({
  imports: [
    StorageModule,
    DishesModule,
    RestaurantsModule,
    NotificationsQueueModule,
  ],
  providers: [MaintenanceService],
  exports: [MaintenanceService],
})
export class MaintenanceModule {}
