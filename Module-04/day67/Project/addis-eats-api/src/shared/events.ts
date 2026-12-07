import type { OrderStatus } from '../orders/order.types';

export const ORDER_STATUS_CHANGED_EVENT = 'order.status.changed';

export interface OrderStatusEvent {
  orderId: number;
  status: OrderStatus;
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
