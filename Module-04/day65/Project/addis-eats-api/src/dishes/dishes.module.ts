import { Module } from '@nestjs/common';
import { RestaurantOwnershipGuard } from '../common/guards/restaurant-ownership.guard';
import { StorageModule } from '../common/storage/storage.module';
import { RestaurantsModule } from '../restaurants/restaurants.module';
import { DishesController } from './dishes.controller';
import { DISH_REPOSITORY } from './dish.tokens';
import { DishOwnershipGuard } from './guards/dish-ownership.guard';
import { InMemoryDishRepository } from './dishes.repository';
import { DishesService } from './dishes.service';
import { RestaurantDishesController } from './restaurant-dishes.controller';

@Module({
  imports: [RestaurantsModule, StorageModule],
  controllers: [DishesController, RestaurantDishesController],
  providers: [
    DishesService,
    RestaurantOwnershipGuard,
    DishOwnershipGuard,
    {
      provide: DISH_REPOSITORY,
      useClass: InMemoryDishRepository,
    },
  ],
  exports: [DishesService],
})
export class DishesModule {}
