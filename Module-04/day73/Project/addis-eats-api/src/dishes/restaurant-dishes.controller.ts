import {
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { ResourceNotFoundError } from '../common/errors/resource-not-found.error';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { DishPageQueryDto } from './dto/dish-page.query';
import { DishDto, PagedDishDto } from './dto/dish-response.dto';
import { DishesService } from './dishes.service';

@SkipThrottle({ strict: true })
@ApiTags('dishes')
@Controller('restaurants/:restaurantId/dishes')
export class RestaurantDishesController {
  constructor(
    private readonly restaurantsService: RestaurantsService,
    private readonly dishesService: DishesService,
  ) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List dishes belonging to a restaurant' })
  @ApiOkResponse({ type: PagedDishDto })
  @ApiBadRequestResponse({
    description: 'The restaurant ID or pagination parameters are invalid',
  })
  @ApiNotFoundResponse({ description: 'The restaurant does not exist' })
  @Header('Cache-Control', 'public, max-age=60')
  findByRestaurant(
    @Param('restaurantId', ParseIntPipe) restaurantId: number,
    @Query() query: DishPageQueryDto,
  ): PagedDishDto {
    this.restaurantsService.findOne(restaurantId);

    return this.dishesService.findByRestaurant(
      restaurantId,
      query.limit,
      query.offset,
    );
  }

  @Public()
  @Get(':dishId')
  @ApiOperation({ summary: 'Get one dish belonging to a restaurant' })
  @ApiOkResponse({ type: DishDto })
  @ApiBadRequestResponse({
    description: 'A restaurant or dish ID must be an integer',
  })
  @ApiNotFoundResponse({
    description: 'The restaurant or its requested dish does not exist',
  })
  @Header('Cache-Control', 'public, max-age=60')
  findOneForRestaurant(
    @Param('restaurantId', ParseIntPipe) restaurantId: number,
    @Param('dishId', ParseIntPipe) dishId: number,
  ): DishDto {
    this.restaurantsService.findOne(restaurantId);
    const dish = this.dishesService.findOne(dishId);

    if (dish.restaurantId !== restaurantId) {
      throw new ResourceNotFoundError('Dish', dishId);
    }

    return dish;
  }
}
