import type { Role } from '../common/decorators/roles.decorator';
import type { OrderStatus } from './order.types';

export interface Transition {
  to: OrderStatus;
  roles: Role[];
}

export const TRANSITIONS: Record<OrderStatus, Transition[]> = {
  PENDING: [
    { to: 'PREPARING', roles: ['restaurant'] },
    { to: 'CANCELLED', roles: ['customer', 'restaurant'] },
  ],

  PREPARING: [
    { to: 'ON_THE_WAY', roles: ['courier'] },
    { to: 'CANCELLED', roles: ['restaurant'] },
  ],

  ON_THE_WAY: [{ to: 'DELIVERED', roles: ['courier'] }],

  DELIVERED: [],
  CANCELLED: [],
  REFUNDED: [],
};
