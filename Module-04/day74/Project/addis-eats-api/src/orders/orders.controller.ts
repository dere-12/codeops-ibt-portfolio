import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { CheckPolicy } from '../common/decorators/check-policy.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentOrder } from '../common/decorators/current-order.decorator';
import { OrderPolicyGuard } from '../common/guards/order-policy.guard';
import type { Order } from './order.types';
import { CreateOrderDto } from './dto/create-order.dto';
import { FindOrdersQuery } from './dto/find-orders.query';
import { OrderDto, PagedOrderDto } from './dto/order-response.dto';
import { UpdateStatusDto } from './dto/update-status.dto';
import { OrdersService } from './orders.service';

@SkipThrottle({ strict: true })
@ApiTags('orders')
@ApiBearerAuth()
@ApiUnauthorizedResponse({
  description: 'A valid Bearer access token is required',
})
@Controller('orders')
@UseGuards(OrderPolicyGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @Roles('customer', 'courier', 'staff')
  @ApiOperation({
    summary: 'List orders visible to the current user, newest first',
  })
  @ApiOkResponse({ type: PagedOrderDto })
  @ApiBadRequestResponse({
    description: 'An order filter, sort or paging parameter is invalid',
  })
  @ApiForbiddenResponse({
    description: 'The current user role cannot read orders',
  })
  @Header('Cache-Control', 'no-store')
  findAll(
    @Query() query: FindOrdersQuery,
    @Req() request: AuthenticatedRequest,
  ): PagedOrderDto {
    return this.ordersService.findAll(query, request.user);
  }

  @Get(':id')
  @Roles('customer', 'courier', 'staff')
  @CheckPolicy('read')
  @ApiOperation({ summary: 'Get an order visible to the current user' })
  @ApiOkResponse({ type: OrderDto })
  @ApiBadRequestResponse({ description: 'The order ID must be an integer' })
  @ApiForbiddenResponse({
    description: 'The current user role cannot read orders',
  })
  @ApiNotFoundResponse({
    description: 'The order does not exist or is not visible to this user',
  })
  @Header('Cache-Control', 'no-store')
  findOne(@CurrentOrder() order: Order): OrderDto {
    return order;
  }

  @Post()
  @Roles('customer')
  @ApiOperation({ summary: 'Place an order using dish IDs and quantities' })
  @ApiCreatedResponse({
    type: OrderDto,
    description: 'Order created; totalSantim is calculated by the server',
  })
  @ApiBadRequestResponse({
    description: 'The order data failed validation',
  })
  @ApiForbiddenResponse({
    description: 'Only customers may place orders',
  })
  @ApiNotFoundResponse({
    description: 'The restaurant or a selected dish does not exist',
  })
  @ApiConflictResponse({
    description: 'The restaurant is closed',
  })
  @ApiResponse({
    status: 422,
    description: 'One or more selected dishes do not belong to this restaurant',
  })
  @Header('Cache-Control', 'no-store')
  create(
    @Body() dto: CreateOrderDto,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ): OrderDto {
    const requestIdHeader = request.headers['x-request-id'];
    const reqId =
      typeof requestIdHeader === 'string' ? requestIdHeader : undefined;

    const order = this.ordersService.create(dto, request.user.id, reqId);

    response.setHeader('Location', `/api/v1/orders/${order.id}`);

    return order;
  }

  @Patch(':id/status')
  @Roles('restaurant', 'courier', 'staff')
  @CheckPolicy('updateStatus')
  @ApiOperation({
    summary: 'Update an assigned order status using an allowed transition',
  })
  @ApiOkResponse({ type: OrderDto })
  @ApiBadRequestResponse({
    description: 'The order ID or status is invalid',
  })
  @ApiForbiddenResponse({
    description: 'Only the assigned courier or staff may update order status',
  })
  @ApiNotFoundResponse({
    description: 'The order does not exist or is not assigned to this courier',
  })
  @ApiConflictResponse({
    description: 'The requested status transition is not allowed',
  })
  @Header('Cache-Control', 'no-store')
  updateStatus(
    @CurrentOrder() order: Order,
    @Body() dto: UpdateStatusDto,
    @Req() request: AuthenticatedRequest,
  ): OrderDto {
    return this.ordersService.updateStatus(order, dto.status, request.user);
  }

  @Delete(':id')
  @Roles('customer', 'staff')
  @CheckPolicy('cancel')
  @ApiOperation({ summary: 'Cancel an order' })
  @ApiResponse({
    status: 204,
    description: 'Order cancelled',
  })
  @ApiBadRequestResponse({
    description: 'The order ID must be an integer',
  })
  @ApiForbiddenResponse({
    description: 'The current user role cannot cancel orders',
  })
  @ApiNotFoundResponse({
    description: 'The order does not exist or is not owned by this customer',
  })
  @ApiConflictResponse({
    description: 'The order cannot be cancelled in its current status',
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @Header('Cache-Control', 'no-store')
  cancel(
    @CurrentOrder() order: Order,
    @Req() request: AuthenticatedRequest,
  ): void {
    this.ordersService.cancel(order, request.user);
  }
}
