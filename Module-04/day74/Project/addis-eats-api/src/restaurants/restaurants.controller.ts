import {
  BadRequestException,
  Body,
  Controller,
  FileTypeValidator,
  Get,
  Header,
  HttpStatus,
  MaxFileSizeValidator,
  Param,
  ParseFilePipe,
  ParseIntPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { RestaurantOwnershipGuard } from '../common/guards/restaurant-ownership.guard';
import { ParseAreaPipe } from '../common/pipes/parse-area.pipe';
import { MAX_IMAGE_FILE_SIZE } from '../common/storage/upload.constants';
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
  @ApiQuery({
    name: 'area',
    required: false,
    enum: ['Bole', 'Kazanchis', 'Piassa', 'Megenagna'],
    example: 'Bole',
    description: 'Filter restaurants by delivery area.',
  })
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
  @ApiNotFoundResponse({
    description: 'The restaurant does not exist',
  })
  @Header('Cache-Control', 'public, max-age=60')
  findOne(@Param('id', ParseIntPipe) id: number): RestaurantDto {
    return this.restaurantsService.findOne(id);
  }

  @Post(':restaurantId/image')
  @Roles('restaurant', 'staff')
  @UseGuards(RestaurantOwnershipGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_IMAGE_FILE_SIZE },
    }),
  )
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
      required: ['file'],
    },
  })
  @ApiOperation({ summary: 'Upload or replace a restaurant image' })
  @ApiCreatedResponse({
    type: RestaurantDto,
    description: 'Restaurant image uploaded and processed',
  })
  @ApiUnauthorizedResponse({
    description: 'A valid Bearer access token is required',
  })
  @ApiBadRequestResponse({
    description: 'The file field is missing or invalid',
  })
  @ApiForbiddenResponse({
    description: 'Only the restaurant owner or staff may upload this image',
  })
  @ApiNotFoundResponse({
    description: 'The restaurant does not exist or is not owned by this user',
  })
  @ApiResponse({
    status: 413,
    description: 'The uploaded file exceeds 2 MB',
  })
  @ApiResponse({
    status: 422,
    description: 'The file is not an accepted image',
  })
  @Header('Cache-Control', 'no-store')
  uploadImage(
    @Param('restaurantId', ParseIntPipe) restaurantId: number,
    @UploadedFile(
      new ParseFilePipe({
        fileIsRequired: false,
        validators: [
          new MaxFileSizeValidator({ maxSize: MAX_IMAGE_FILE_SIZE }),
          new FileTypeValidator({
            fileType: /^image\/(jpeg|png|webp)$/,
            skipMagicNumbersValidation: true,
          }),
        ],
        errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
      }),
    )
    file: Express.Multer.File | undefined,
  ): Promise<RestaurantDto> {
    if (!file) {
      throw new BadRequestException('The file field is required');
    }

    return this.restaurantsService.setImage(restaurantId, file);
  }

  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a restaurant' })
  @ApiCreatedResponse({
    type: RestaurantDto,
    description: 'Restaurant created',
  })
  @ApiUnauthorizedResponse({
    description: 'A valid Bearer access token is required',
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
