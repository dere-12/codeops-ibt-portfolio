import { IsIn } from 'class-validator';
import { ORDER_STATUSES, type OrderStatus } from '../order.types';

export class UpdateStatusDto {
  /**
   * New status for the order.
   * @example "PREPARING"
   */
  @IsIn([...ORDER_STATUSES])
  status!: OrderStatus;
}
