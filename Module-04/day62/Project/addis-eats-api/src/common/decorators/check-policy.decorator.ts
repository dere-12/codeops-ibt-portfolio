import { SetMetadata } from '@nestjs/common';
import type { OrderAction } from '../policies/order.policy';

export const POLICY_KEY = 'order-policy-action';

export const CheckPolicy = (action: OrderAction) =>
  SetMetadata(POLICY_KEY, action);
