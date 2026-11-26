import {
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { RestaurantOwnershipGuard } from '../common/guards/restaurant-ownership.guard';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { PagedOrderDto } from './dto/order-response.dto';
import { OrdersService } from './orders.service';

@SkipThrottle({ strict: true })
@ApiTags('orders')
@ApiBearerAuth()
@Roles('restaurant', 'staff')
@UseGuards(RestaurantOwnershipGuard)
@ApiUnauthorizedResponse({
  description: 'A valid Bearer access token is required',
})
@ApiForbiddenResponse({
  description: 'Only restaurant users and staff may read restaurant orders',
})
@Controller('restaurants/:restaurantId/orders')
export class RestaurantOrdersController {
  constructor(
    private readonly restaurantsService: RestaurantsService,
    private readonly ordersService: OrdersService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List orders placed with a restaurant' })
  @ApiOkResponse({ type: PagedOrderDto })
  @ApiBadRequestResponse({
    description: 'The restaurant ID must be an integer',
  })
  @ApiNotFoundResponse({
    description: 'The restaurant does not exist or is not linked to this user',
  })
  @Header('Cache-Control', 'no-store')
  findByRestaurant(
    @Param('restaurantId', ParseIntPipe) restaurantId: number,
  ): PagedOrderDto {
    this.restaurantsService.findOne(restaurantId);

    return this.ordersService.findByRestaurant(restaurantId);
  }
}
