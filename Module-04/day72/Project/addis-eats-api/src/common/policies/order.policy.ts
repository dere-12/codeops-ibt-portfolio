import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../../auth/auth.types';
import type { Order } from '../../orders/order.types';

export type OrderAction = 'read' | 'cancel' | 'updateStatus';

@Injectable()
export class OrderPolicy {
  can(user: AuthenticatedUser, action: OrderAction, order: Order): boolean {
    if (user.roles.includes('staff')) {
      return true;
    }

    switch (action) {
      case 'read':
        return order.customerId === user.id || order.courierId === user.id;

      case 'cancel':
        return order.customerId === user.id && order.status === 'PENDING';

      case 'updateStatus':
        return (
          order.courierId === user.id ||
          (user.roles.includes('restaurant') &&
            user.restaurantId === order.restaurantId)
        );

      default: {
        const unreachable: never = action;
        return unreachable;
      }
    }
  }
}
