import { Module } from '@nestjs/common';
import { RestaurantOwnershipGuard } from '../common/guards/restaurant-ownership.guard';
import { StorageModule } from '../common/storage/storage.module';
import { RestaurantsController } from './restaurants.controller';
import { RESTAURANT_REPOSITORY } from './restaurant.tokens';
import { InMemoryRestaurantRepository } from './restaurants.repository';
import { RestaurantsService } from './restaurants.service';

@Module({
  imports: [StorageModule],
  controllers: [RestaurantsController],
  providers: [
    RestaurantOwnershipGuard,
    RestaurantsService,
    {
      provide: RESTAURANT_REPOSITORY,
      useClass: InMemoryRestaurantRepository,
    },
  ],
  exports: [RESTAURANT_REPOSITORY, RestaurantsService],
})
export class RestaurantsModule {}
