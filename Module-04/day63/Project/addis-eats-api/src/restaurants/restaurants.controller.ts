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
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ParseAreaPipe } from '../common/pipes/parse-area.pipe';
import { Public } from '../common/decorators/public.decorator';
import { CreateRestaurantDto } from './dto/create-restaurant.dto';
import { FindRestaurantsQuery } from './dto/find-restaurants.query';
import {
  PagedRestaurantDto,
  RestaurantDto,
} from './dto/restaurant-response.dto';
import type { Area } from './restaurant.types';
import { RestaurantsService } from './restaurants.service';

@SkipThrottle({ strict: true })
@ApiTags('restaurants')
@Controller('restaurants')
export class RestaurantsController {
  constructor(private readonly restaurantsService: RestaurantsService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'List restaurants, optionally filtered by area or availability',
  })
  @ApiOkResponse({ type: PagedRestaurantDto })
  @ApiBadRequestResponse({
    description: 'An area or query parameter is invalid',
  })
  @Header('Cache-Control', 'public, max-age=60')
  findAll(
    @Query() query: FindRestaurantsQuery,
    @Query('area', ParseAreaPipe) area?: Area,
  ): PagedRestaurantDto {
    return this.restaurantsService.findAll(query, area);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get one restaurant by ID' })
  @ApiOkResponse({ type: RestaurantDto })
  @ApiBadRequestResponse({
    description: 'The restaurant ID must be an integer',
  })
  @ApiNotFoundResponse({ description: 'The restaurant does not exist' })
  @Header('Cache-Control', 'public, max-age=60')
  findOne(@Param('id', ParseIntPipe) id: number): RestaurantDto {
    return this.restaurantsService.findOne(id);
  }

  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a restaurant' })
  @ApiCreatedResponse({
    type: RestaurantDto,
    description: 'Restaurant created',
  })
  @ApiBadRequestResponse({
    description: 'The restaurant data failed validation',
  })
  @Header('Cache-Control', 'no-store')
  create(
    @Body() dto: CreateRestaurantDto,
    @Res({ passthrough: true }) response: Response,
  ): RestaurantDto {
    const restaurant = this.restaurantsService.create(dto);

    response.setHeader('Location', `/api/v1/restaurants/${restaurant.id}`);

    return restaurant;
  }
}
