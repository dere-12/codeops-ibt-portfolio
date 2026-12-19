import { SetMetadata } from '@nestjs/common';
import type { DishAction } from '../dish.policy';

export const DISH_POLICY_KEY = 'dish-policy-action';

export const CheckDishPolicy = (action: DishAction) =>
  SetMetadata(DISH_POLICY_KEY, action);
