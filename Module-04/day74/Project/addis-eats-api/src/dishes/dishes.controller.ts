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
  Patch,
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
import { MAX_IMAGE_FILE_SIZE } from '../common/storage/upload.constants';
import { CheckDishPolicy } from './decorators/check-dish-policy.decorator';
import { CurrentDish } from './decorators/current-dish.decorator';
import { DishPolicyGuard } from './guards/dish-policy.guard';
import { DishOwnershipGuard } from './guards/dish-ownership.guard';
import { CreateDishDto } from './dto/create-dish.dto';
import { UpdateDishDto } from './dto/update-dish.dto';
import { DishDto, PagedDishDto } from './dto/dish-response.dto';
import type { DishResponse } from './dish.types';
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
  @ApiQuery({
    name: 'restaurantId',
    required: false,
    type: Number,
    example: 1,
    description: 'Filter dishes by restaurant ID.',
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
  @ApiBadRequestResponse({
    description: 'The dish ID must be an integer',
  })
  @ApiNotFoundResponse({
    description: 'The dish does not exist',
  })
  @Header('Cache-Control', 'public, max-age=60')
  findOne(@Param('id', ParseIntPipe) id: number): DishDto {
    return this.dishesService.findOne(id);
  }

  @Post(':id/image')
  @Roles('restaurant', 'staff')
  @UseGuards(DishOwnershipGuard)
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
  @ApiOperation({ summary: 'Upload or replace a dish image' })
  @ApiCreatedResponse({
    type: DishDto,
    description: 'Dish image uploaded and processed',
  })
  @ApiUnauthorizedResponse({
    description: 'A valid Bearer access token is required',
  })
  @ApiBadRequestResponse({
    description: 'The file field is missing or invalid',
  })
  @ApiForbiddenResponse({
    description: 'Only restaurant users and staff may upload dish images',
  })
  @ApiNotFoundResponse({
    description: 'The dish does not exist or belongs to another restaurant',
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
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile(
      new ParseFilePipe({
        fileIsRequired: false,
        validators: [
          new MaxFileSizeValidator({
            maxSize: MAX_IMAGE_FILE_SIZE,
          }),
          new FileTypeValidator({
            fileType: /^image\/(jpeg|png|webp)$/,
            skipMagicNumbersValidation: true,
          }),
        ],
        errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
      }),
    )
    file: Express.Multer.File | undefined,
  ): Promise<DishDto> {
    if (!file) {
      throw new BadRequestException('The file field is required');
    }

    return this.dishesService.setImage(id, file);
  }

  @Patch(':id')
  @Roles('restaurant', 'staff')
  @CheckDishPolicy('manage')
  @UseGuards(DishPolicyGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a dish name or price' })
  @ApiOkResponse({ type: DishDto, description: 'Dish updated' })
  @ApiUnauthorizedResponse({
    description: 'A valid Bearer access token is required',
  })
  @ApiBadRequestResponse({
    description: 'The dish ID or update data is invalid',
  })
  @ApiForbiddenResponse({
    description: 'Only restaurant users and staff may update dishes',
  })
  @ApiNotFoundResponse({
    description: 'The dish does not exist or belongs to another restaurant',
  })
  @Header('Cache-Control', 'no-store')
  update(
    @CurrentDish() dish: DishResponse,
    @Body() dto: UpdateDishDto,
  ): DishDto {
    return this.dishesService.update(dish.id, dto);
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
  @ApiUnauthorizedResponse({
    description: 'A valid Bearer access token is required',
  })
  @ApiBadRequestResponse({
    description: 'The dish data failed validation',
  })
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
