import { createParamDecorator } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import type { DishResponse } from '../dish.types';

export const CurrentDish = createParamDecorator(
  (_data: unknown, context: ExecutionContext): DishResponse => {
    const request = context.switchToHttp().getRequest<{ dish: DishResponse }>();

    return request.dish!;
  },
);
