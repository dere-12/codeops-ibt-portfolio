import { Injectable, NotFoundException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../../auth/auth.types';

type RequestWithRestaurant = Request & {
  user: AuthenticatedUser;
  body?: { restaurantId?: unknown };
  params: Request['params'] & { restaurantId?: string };
};

@Injectable()
export class RestaurantOwnershipGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithRestaurant>();
    const user = request.user;

    if (user.roles.includes('staff')) {
      return true;
    }

    const rawRestaurantId =
      request.params.restaurantId ?? request.body?.restaurantId;

    if (rawRestaurantId === undefined || rawRestaurantId === null) {
      return true;
    }

    const isInteger =
      typeof rawRestaurantId === 'number'
        ? Number.isInteger(rawRestaurantId)
        : typeof rawRestaurantId === 'string' &&
          /^-?\d+$/.test(rawRestaurantId);

    if (!isInteger) {
      return true;
    }

    const restaurantId = Number(rawRestaurantId);
    if (restaurantId < 1) {
      return true;
    }

    if (user.restaurantId !== restaurantId) {
      throw new NotFoundException('Restaurant not found');
    }

    return true;
  }
}
