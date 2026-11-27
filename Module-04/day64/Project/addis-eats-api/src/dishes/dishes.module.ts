import { Module } from '@nestjs/common';
import { RestaurantOwnershipGuard } from '../common/guards/restaurant-ownership.guard';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { DishesController } from './dishes.controller';
import { DISH_REPOSITORY } from './dish.tokens';
import { InMemoryDishRepository } from './dishes.repository';
import { DishesService } from './dishes.service';
import { RestaurantDishesController } from './restaurant-dishes.controller';

@Module({
  imports: [RestaurantsModule],
  controllers: [DishesController, RestaurantDishesController],
  providers: [
    DishesService,
    RestaurantOwnershipGuard,
    {
      provide: DISH_REPOSITORY,
      useClass: InMemoryDishRepository,
    },
  ],
  exports: [DishesService],
})
export class DishesModule {}
