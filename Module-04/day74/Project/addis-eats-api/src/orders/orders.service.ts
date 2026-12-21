import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PinoLogger } from 'nestjs-pino';
import type { AuthenticatedUser } from '../auth/auth.types';
import { ResourceNotFoundError } from '../common/errors/resource-not-found.error';
import type { Page } from '../common/page';
import { DishNotOnMenuError } from '../dishes/dish.errors';
import { DishesService } from '../dishes/dishes.service';
import { RestaurantClosedError } from '../restaurants/restaurant.errors';
import { RestaurantsService } from '../restaurants/restaurants.service';
import {
  ORDER_CONFIRMED_EVENT,
  ORDER_STATUS_CHANGED_EVENT,
} from '../shared/events';
import type { OrderConfirmedEvent, OrderStatusEvent } from '../shared/events';
import { InvalidTransitionError, OrderNotFoundError } from './order.errors';
import { ORDER_REPOSITORY } from './order.tokens';
import type { OrderRepository } from './order.repository';
import type {
  Area,
  CreateOrderInput,
  Order,
  OrderDish,
  OrderStatus,
} from './order.types';
import type { FindOrdersQuery } from './dto/find-orders.query';
import { TRANSITIONS } from './transitions';

@Injectable()
export class OrdersService {
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly repository: OrderRepository,
    private readonly restaurantsService: RestaurantsService,
    private readonly dishesService: DishesService,
    private readonly logger: PinoLogger,
    private readonly events: EventEmitter2,
  ) {
    this.logger.setContext(OrdersService.name);
  }

  findAll(query: FindOrdersQuery, user: AuthenticatedUser): Page<Order> {
    let orders = this.repository.all();

    if (!user.roles.includes('staff')) {
      const canReadOwnOrders = user.roles.includes('customer');
      const canReadAssignedOrders = user.roles.includes('courier');

      orders = orders.filter(
        (order) =>
          (canReadOwnOrders && order.customerId === user.id) ||
          (canReadAssignedOrders && order.courierId === user.id),
      );
    }

    if (query.status !== undefined) {
      orders = orders.filter((order) => query.status!.includes(order.status));
    }

    if (query.area !== undefined) {
      orders = orders.filter((order) => order.area === query.area);
    }

    const descending = query.sort.startsWith('-');

    const sortField: 'customer' | 'area' | 'totalSantim' =
      query.sort === '-customer'
        ? 'customer'
        : query.sort === '-area'
          ? 'area'
          : query.sort === '-totalSantim'
            ? 'totalSantim'
            : query.sort;

    orders = [...orders].sort((a, b) => {
      const first = a[sortField];
      const second = b[sortField];

      const result =
        typeof first === 'number' && typeof second === 'number'
          ? first - second
          : String(first).localeCompare(String(second));

      return descending ? -result : result;
    });

    return this.toPage(orders, query.limit, query.offset);
  }

  findByRestaurant(restaurantId: number): Page<Order> {
    const orders = this.repository
      .all()
      .filter((order) => order.restaurantId === restaurantId)
      .sort((a, b) => a.customer.localeCompare(b.customer));

    return this.toPage(orders, 20, 0);
  }

  findOne(id: number): Order {
    const order = this.repository.byId(id);

    if (!order) {
      throw new OrderNotFoundError(id);
    }

    return order;
  }

  create(input: CreateOrderInput, customerId: number, reqId?: string): Order {
    const restaurant = this.restaurantsService.findOne(input.restaurantId);

    if (!restaurant.isOpen) {
      throw new RestaurantClosedError(restaurant.id);
    }

    const requestedDishIds = [
      ...new Set(input.lines.map((line) => line.dishId)),
    ];

    const menuDishes = this.dishesService.findByIds(requestedDishIds);
    const foundDishIds = new Set(menuDishes.map((dish) => dish.id));

    const missingDishId = requestedDishIds.find(
      (dishId) => !foundDishIds.has(dishId),
    );

    if (missingDishId !== undefined) {
      throw new ResourceNotFoundError('Dish', missingDishId);
    }

    if (menuDishes.some((dish) => dish.restaurantId !== restaurant.id)) {
      throw new DishNotOnMenuError(restaurant.id);
    }

    const dishesById = new Map(
      menuDishes.map((dish) => [dish.id, dish] as const),
    );

    const orderDishes: OrderDish[] = input.lines.map((line) => {
      const dish = dishesById.get(line.dishId);

      if (!dish) {
        throw new ResourceNotFoundError('Dish', line.dishId);
      }

      return {
        name: dish.name,
        priceSantim: dish.priceSantim,
        quantity: line.quantity,
      };
    });

    const totalSantim = this.priceOrder(orderDishes);

    const nextId =
      Math.max(0, ...this.repository.all().map((order) => order.id)) + 1;

    const order: Order = {
      id: nextId,
      customer: input.customer,
      customerId,
      area: input.area,
      status: 'PENDING',
      restaurantId: restaurant.id,
      dishes: orderDishes,
      paymentMethod: input.paymentMethod ?? 'CASH',
      totalSantim,
      ...(input.telebirrPhone ? { telebirrPhone: input.telebirrPhone } : {}),
    };

    this.repository.add(order);

    this.logger.info(
      {
        ...(reqId ? { reqId } : {}),
        orderId: order.id,
        area: order.area,
      },
      'order created',
    );

    const event: OrderConfirmedEvent = {
      eventId: randomUUID(),
      orderId: order.id,
      ...(reqId ? { reqId } : {}),
    };

    this.events.emit(ORDER_CONFIRMED_EVENT, event);

    return order;
  }

  updateStatus(
    order: Order,
    next: OrderStatus,
    user: AuthenticatedUser,
  ): Order {
    const isStaff = user.roles.includes('staff');

    const allowed = TRANSITIONS[order.status].find(
      (transition) =>
        transition.to === next &&
        transition.roles.some((role) => user.roles.includes(role)),
    );

    if (!isStaff && !allowed) {
      throw new InvalidTransitionError(order.status, next);
    }

    const updatedOrder: Order = { ...order, status: next };

    this.repository.add(updatedOrder);

    const event: OrderStatusEvent = {
      orderId: updatedOrder.id,
      from: order.status,
      to: updatedOrder.status,
      customerId: updatedOrder.customerId,
      ...(updatedOrder.courierId !== undefined
        ? { courierId: updatedOrder.courierId }
        : {}),
      status: updatedOrder.status,
      at: new Date().toISOString(),
    };

    this.events.emit(ORDER_STATUS_CHANGED_EVENT, event);

    return updatedOrder;
  }

  cancel(order: Order, user: AuthenticatedUser): void {
    const isStaff = user.roles.includes('staff');

    if (!isStaff && order.customerId !== user.id) {
      throw new OrderNotFoundError(order.id);
    }

    if (!isStaff && order.status !== 'PENDING') {
      throw new InvalidTransitionError(order.status, 'CANCELLED');
    }

    this.updateStatus(order, 'CANCELLED', user);
  }

  remove(id: number): void {
    this.repository.remove(id);
  }

  feesByArea(): Record<Area, number> {
    return {
      Bole: 4000,
      Kazanchis: 6000,
      Piassa: 6000,
      Megenagna: 6000,
    };
  }

  summarise<K extends keyof Order>(key: K): Order[K][] {
    return this.repository.all().map((order) => order[key]);
  }

  private priceOrder(dishes: OrderDish[]): number {
    return dishes.reduce(
      (total, dish) => total + dish.priceSantim * dish.quantity,
      0,
    );
  }

  private toPage(orders: Order[], limit: number, offset: number): Page<Order> {
    const total = orders.length;

    return {
      items: orders.slice(offset, offset + limit),
      total,
      limit,
      offset,
    };
  }
}
