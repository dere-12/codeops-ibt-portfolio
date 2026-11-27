import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RestaurantOwnershipGuard } from '../common/guards/restaurant-ownership.guard';
import { CreateDishDto } from './dto/create-dish.dto';
import { DishDto, PagedDishDto } from './dto/dish-response.dto';
import { DishesService } from './dishes.service';

@SkipThrottle({ strict: true })
@ApiTags('dishes')
@Controller('dishes')
export class DishesController {
  constructor(private readonly dishesService: DishesService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'List dishes, optionally filtered by restaurant ID',
  })
  @ApiOkResponse({ type: PagedDishDto })
  @ApiBadRequestResponse({
    description: 'The restaurantId query parameter must be an integer',
  })
  @Header('Cache-Control', 'public, max-age=60')
  findAll(
    @Query('restaurantId', new ParseIntPipe({ optional: true }))
    restaurantId?: number,
  ): PagedDishDto {
    return this.dishesService.findAll(restaurantId);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get one dish by ID' })
  @ApiOkResponse({ type: DishDto })
  @ApiBadRequestResponse({ description: 'The dish ID must be an integer' })
  @ApiNotFoundResponse({ description: 'The dish does not exist' })
  @Header('Cache-Control', 'public, max-age=60')
  findOne(@Param('id', ParseIntPipe) id: number): DishDto {
    return this.dishesService.findOne(id);
  }

  @Post()
  @Roles('restaurant')
  @UseGuards(RestaurantOwnershipGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a dish for a restaurant' })
  @ApiCreatedResponse({
    type: DishDto,
    description: 'Dish created',
  })
  @ApiBadRequestResponse({ description: 'The dish data failed validation' })
  @ApiForbiddenResponse({
    description: 'Only restaurant users may create dishes for their restaurant',
  })
  @ApiNotFoundResponse({
    description:
      'The selected restaurant does not exist or is not linked to this user',
  })
  @Header('Cache-Control', 'no-store')
  create(
    @Body() dto: CreateDishDto,
    @Res({ passthrough: true }) response: Response,
  ): DishDto {
    const dish = this.dishesService.create(dto);

    response.setHeader('Location', `/api/v1/dishes/${dish.id}`);

    return dish;
  }
}
