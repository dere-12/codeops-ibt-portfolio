import { createParamDecorator } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { Order } from '../../orders/order.types';

export const CurrentOrder = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Order => {
    const request = context.switchToHttp().getRequest<{ order: Order }>();
    return request.order;
  },
);
