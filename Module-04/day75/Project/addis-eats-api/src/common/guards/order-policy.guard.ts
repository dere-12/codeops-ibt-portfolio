import { BadRequestException, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PinoLogger } from 'nestjs-pino';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { OrderNotFoundError } from '../../orders/order.errors';
import type { Order } from '../../orders/order.types';
import { OrdersService } from '../../orders/orders.service';
import { POLICY_KEY } from '../decorators/check-policy.decorator';
import type { OrderAction } from '../policies/order.policy';
import { OrderPolicy } from '../policies/order.policy';

type RequestWithOrder = Request & {
  user: AuthenticatedUser;
  order?: Order;
};

@Injectable()
export class OrderPolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly orders: OrdersService,
    private readonly policy: OrderPolicy,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(OrderPolicyGuard.name);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const action = this.reflector.get<OrderAction>(
      POLICY_KEY,
      context.getHandler(),
    );

    if (!action) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithOrder>();
    const rawId = request.params.id;

    if (typeof rawId !== 'string' || !/^-?\d+$/.test(rawId)) {
      throw new BadRequestException('The order ID must be an integer');
    }

    const id = Number(rawId);
    const order = await this.orders.findOne(id);

    request.order = order;

    if (this.policy.can(request.user, action, order)) {
      return true;
    }

    const ownsForCancel =
      action === 'cancel' && order.customerId === request.user.id;

    const assignedForStatusUpdate =
      action === 'updateStatus' && order.courierId === request.user.id;

    if (ownsForCancel || assignedForStatusUpdate) {
      return true;
    }

    this.logger.warn(
      { userId: request.user.id, orderId: id, action },
      'Order access denied',
    );

    throw new OrderNotFoundError(id);
  }
}
