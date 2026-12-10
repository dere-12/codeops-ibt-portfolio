import { Module } from '@nestjs/common';
import { NotificationsQueueModule } from '../notifications/notifications-queue.module';
import { AuthModule } from '../auth/auth.module';
import { RestaurantOwnershipGuard } from '../common/guards/restaurant-ownership.guard';
import { OrderPolicyGuard } from '../common/guards/order-policy.guard';
import { OrderPolicy } from '../common/policies/order.policy';
import { WsAuthService } from '../common/ws/ws-auth.service';
import { DishesModule } from '../dishes/dishes.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { UsersModule } from '../users/users.module';
import { MailModule } from '../common/mail/mail.module';
import { NotificationsService } from '../notifications/notifications.service';
import { InMemoryOrderRepository } from './order.repository';
import { ORDER_REPOSITORY } from './order.tokens';
import { OrdersController } from './orders.controller';
import { OrdersGateway } from './orders.gateway';
import { OrdersService } from './orders.service';
import { RestaurantOrdersController } from './restaurant-orders.controller';

@Module({
  imports: [
    AuthModule,
    RestaurantsModule,
    DishesModule,
    UsersModule,
    MailModule,
    NotificationsQueueModule,
  ],
  controllers: [OrdersController, RestaurantOrdersController],
  providers: [
    OrdersService,
    OrdersGateway,
    WsAuthService,
    NotificationsService,
    OrderPolicy,
    OrderPolicyGuard,
    RestaurantOwnershipGuard,
    {
      provide: ORDER_REPOSITORY,
      useClass: InMemoryOrderRepository,
    },
  ],
  exports: [OrdersService, NotificationsService],
})
export class OrdersModule {}
