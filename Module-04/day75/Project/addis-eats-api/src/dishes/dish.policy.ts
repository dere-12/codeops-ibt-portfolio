
import { Injectable } from '@nestjs/common';
import type { AuthenticatedUser } from '../auth/auth.types';
import type { DishResponse } from './dish.types';

export type DishAction = 'manage';

@Injectable()
export class DishPolicy {
  can(
    user: AuthenticatedUser,
    action: DishAction,
    dish: DishResponse,
  ): boolean {
    if (user.roles.includes('staff')) {
      return true;
    }

    if (action === 'manage') {
      return (
        user.roles.includes('restaurant') &&
        user.restaurantId === dish.restaurantId
      );
    }

    return false;
  }
}
