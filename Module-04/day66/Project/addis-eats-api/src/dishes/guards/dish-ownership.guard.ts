import { Injectable, NotFoundException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/auth.types';
import { DishesService } from '../dishes.service';

@Injectable()
export class DishOwnershipGuard implements CanActivate {
  constructor(private readonly dishesService: DishesService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = request.user;

    if (user.roles.includes('staff')) {
      return true;
    }

    const rawDishId = request.params.id;

    if (typeof rawDishId !== 'string' || !/^-?\d+$/.test(rawDishId)) {
      return true;
    }

    const dish = this.dishesService.findOne(Number(rawDishId));

    if (user.restaurantId !== dish.restaurantId) {
      throw new NotFoundException('Dish not found');
    }

    return true;
  }
}
