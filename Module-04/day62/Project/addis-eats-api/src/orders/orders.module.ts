import { Module } from '@nestjs/common';
import { RestaurantOwnershipGuard } from '../common/guards/restaurant-ownership.guard';
import { OrderPolicyGuard } from '../common/guards/order-policy.guard';
import { OrderPolicy } from '../common/policies/order.policy';
import { DishesModule } from '../dishes/dishes.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { InMemoryOrderRepository } from './order.repository';
import { ORDER_REPOSITORY } from './order.tokens';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { RestaurantOrdersController } from './restaurant-orders.controller';

@Module({
  imports: [RestaurantsModule, DishesModule],
  controllers: [OrdersController, RestaurantOrdersController],
  providers: [
    OrdersService,
    OrderPolicy,
    OrderPolicyGuard,
    RestaurantOwnershipGuard,
    {
      provide: ORDER_REPOSITORY,
      useClass: InMemoryOrderRepository,
    },
  ],
})
export class OrdersModule {}
