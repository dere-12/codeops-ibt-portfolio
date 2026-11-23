import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiSecurity,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Roles } from '../common/decorators/roles.decorator';
import { ApiKeyGuard } from '../common/guards/api-key.guard';
import { CreateOrderDto } from './dto/create-order.dto';
import { FindOrdersQuery } from './dto/find-orders.query';
import { OrderDto, PagedOrderDto } from './dto/order-response.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { OrdersService } from './orders.service';

@ApiTags('orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @ApiOperation({
    summary: 'List orders, newest first, filtered by status or area',
  })
  @ApiOkResponse({ type: PagedOrderDto })
  @ApiBadRequestResponse({
    description: 'An order filter, sort or paging parameter is invalid',
  })
  @Header('Cache-Control', 'no-store')
  findAll(@Query() query: FindOrdersQuery): PagedOrderDto {
    return this.ordersService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one order by ID' })
  @ApiOkResponse({ type: OrderDto })
  @ApiBadRequestResponse({ description: 'The order ID must be an integer' })
  @ApiNotFoundResponse({ description: 'The order does not exist' })
  @Header('Cache-Control', 'no-store')
  findOne(@Param('id', ParseIntPipe) id: number): OrderDto {
    return this.ordersService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Place an order using dish IDs and quantities' })
  @ApiCreatedResponse({
    type: OrderDto,
    description: 'Order created; totalSantim is calculated by the server',
  })
  @ApiBadRequestResponse({ description: 'The order data failed validation' })
  @ApiNotFoundResponse({
    description: 'The restaurant or a selected dish does not exist',
  })
  @ApiConflictResponse({ description: 'The restaurant is closed' })
  @ApiResponse({
    status: 422,
    description: 'One or more selected dishes do not belong to this restaurant',
  })
  @Header('Cache-Control', 'no-store')
  create(
    @Body() dto: CreateOrderDto,
    @Res({ passthrough: true }) response: Response,
  ): OrderDto {
    const order = this.ordersService.create(dto);

    response.setHeader('Location', `/api/v1/orders/${order.id}`);

    return order;
  }

  @Patch(':id/status')
  @ApiOperation({
    summary: 'Update an order status using an allowed transition',
  })
  @ApiOkResponse({ type: OrderDto })
  @ApiBadRequestResponse({
    description: 'The order ID or status is invalid',
  })
  @ApiForbiddenResponse({
    description: 'The current request has no staff role',
  })
  @ApiNotFoundResponse({ description: 'The order does not exist' })
  @ApiConflictResponse({
    description: 'The requested status transition is not allowed',
  })
  @Header('Cache-Control', 'no-store')
  @Roles('staff')
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateStatusDto,
  ): OrderDto {
    return this.ordersService.updateStatus(id, dto.status);
  }

  @UseGuards(ApiKeyGuard)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete an order by ID' })
  @ApiSecurity('apiKey')
  @ApiResponse({
    status: 204,
    description:
      'Order deleted; deleting a missing ID is also treated as no content',
  })
  @ApiBadRequestResponse({ description: 'The order ID must be an integer' })
  @ApiUnauthorizedResponse({ description: 'The x-api-key header is required' })
  @ApiForbiddenResponse({ description: 'The supplied API key is invalid' })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  remove(@Param('id', ParseIntPipe) id: number): void {
    this.ordersService.remove(id);
  }
}
