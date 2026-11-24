import { Controller, Get, Header, Param, ParseIntPipe } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiUnauthorizedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { PagedOrderDto } from './dto/order-response.dto';
import { OrdersService } from './orders.service';

@ApiTags('orders')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'A valid Bearer access token is required',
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
  @ApiNotFoundResponse({ description: 'The restaurant does not exist' })
  @Header('Cache-Control', 'no-store')
  findByRestaurant(
    @Param('restaurantId', ParseIntPipe) restaurantId: number,
  ): PagedOrderDto {
    this.restaurantsService.findOne(restaurantId);

    return this.ordersService.findByRestaurant(restaurantId);
  }
}
