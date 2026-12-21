import type { OrderStatus } from '../orders/order.types';

export const ORDER_CONFIRMED_EVENT = 'order.confirmed';
export const ORDER_STATUS_CHANGED_EVENT = 'order.status.changed';
export const DISH_UPDATED_EVENT = 'dish.updated';

export interface OrderConfirmedEvent {
  eventId: string;

  orderId: number;
  reqId?: string;
}

export interface OrderStatusEvent {
  orderId: number;
  from: OrderStatus;
  to: OrderStatus;
  customerId: number;
  courierId?: number;
  status: OrderStatus;
  at: string;
}

export interface DishUpdatedEvent {
  dishId: number;
  restaurantId: number;
  name: string;
  priceSantim: number;
  at: string;
}

export interface OrderCancelledEvent {
  orderId: number;
  at: string;
}

export const ORDER_EVENTS = {
  status: 'order.status',
  cancelled: 'order.cancelled',
} as const;