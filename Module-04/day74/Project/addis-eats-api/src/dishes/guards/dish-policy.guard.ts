
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { DISH_POLICY_KEY } from '../decorators/check-dish-policy.decorator';
import type { DishAction } from '../dish.policy';
import type { DishResponse } from '../dish.types';
import { DishPolicy } from '../dish.policy';
import { DishesService } from '../dishes.service';

type RequestWithDish = Request & {
  user: AuthenticatedUser;
  dish?: DishResponse;
};

@Injectable()
export class DishPolicyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly dishes: DishesService,
    private readonly policy: DishPolicy,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const action = this.reflector.get<DishAction>(
      DISH_POLICY_KEY,
      context.getHandler(),
    );

    if (!action) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithDish>();
    const rawId = request.params.id;

    if (typeof rawId !== 'string' || !/^\d+$/.test(rawId)) {
      throw new BadRequestException('The dish ID must be an integer');
    }

    const dish = this.dishes.findOne(Number(rawId));
    request.dish = dish;

    if (!this.policy.can(request.user, action, dish)) {
      throw new NotFoundException('Dish not found');
    }

    return true;
  }
}
