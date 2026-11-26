import { ApiProperty } from '@nestjs/swagger';
import type { Page } from '../../common/page';
import type { Area } from '../../restaurants/restaurant.types';
import type {
  Order,
  OrderDish,
  OrderStatus,
  PaymentMethod,
} from '../order.types';

export class OrderDishDto implements OrderDish {
  /**
   * Dish name recorded on the order.
   * @example "Doro Wat"
   */
  name!: string;

  /**
   * Unit price in whole santim.
   * @example 24000
   */
  priceSantim!: number;

  /**
   * Number of units ordered.
   * @example 2
   */
  quantity!: number;
}

export class OrderDto implements Order {
  /**
   * Unique order identifier.
   * @example 1
   */
  id!: number;

  /**
   * Customer's name.
   * @example "Abebe Kebede"
   */
  customer!: string;

  /** User ID of the customer who owns the order. */
  @ApiProperty({ example: 1 })
  customerId!: number;

  /** User ID of the courier assigned to the order, when assigned. */
  @ApiProperty({ required: false, example: 3 })
  courierId?: number;

  /**
   * Delivery area.
   * @example "Bole"
   */
  area!: Area;

  /**
   * Current order status.
   * @example "PENDING"
   */
  status!: OrderStatus;

  /**
   * Restaurant receiving the order.
   * @example 1
   */
  restaurantId!: number;

  /** Dish names, prices and quantities recorded on the order. */
  @ApiProperty({
    type: [OrderDishDto],
    description:
      'Dish names, unit prices and quantities recorded on the order.',
    example: [{ name: 'Doro Wat', priceSantim: 32000, quantity: 2 }],
  })
  dishes!: OrderDishDto[];

  /**
   * Selected payment method.
   * @example "CASH"
   */
  paymentMethod!: PaymentMethod;

  /**
   * TeleBirr number supplied for a TELEBIRR payment.
   * @example "0912345678"
   */
  telebirrPhone?: string;

  /**
   * Total price in whole santim. The server calculates this from the order lines;
   * clients must not submit this value when creating an order.
   * @example 48000
   */
  totalSantim!: number;
}

export class PagedOrderDto implements Page<OrderDto> {
  /** Orders included in this page. */
  @ApiProperty({
    type: [OrderDto],
    description: 'Orders included in this page.',
  })
  items!: OrderDto[];

  /**
   * Number of matching orders before pagination.
   * @example 24
   */
  total!: number;

  /**
   * Maximum number of records returned.
   * @example 20
   */
  limit!: number;

  /**
   * Number of matching records skipped.
   * @example 0
   */
  offset!: number;
}
