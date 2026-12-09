import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Min,
  MinLength,
  Validate,
  ValidateNested,
} from 'class-validator';
import { IsTeleBirrNumber } from '../../common/validators/is-telebirr-number.validator';
import { AREAS, type Area } from '../../restaurants/restaurant.types';
import { TelebirrPhoneRequiredConstraint } from '../validators/telebirr-phone-required.constraint';
import {
  PAYMENT_METHODS,
  type CreateOrderInput,
  type CreateOrderLineInput,
  type PaymentMethod,
} from '../order.types';

export class OrderLineDto implements CreateOrderLineInput {
  /**
   * Identifier of a dish selected from the restaurant's menu.
   * @example 1
   */
  @IsInt()
  @Min(1)
  dishId!: number;

  /**
   * Number of units requested.
   * @example 2
   */
  @IsInt()
  @Min(1)
  quantity!: number;
}

export class CreateOrderDto implements CreateOrderInput {
  /**
   * Customer's full name.
   * @example "Abebe Kebede"
   */
  @IsString()
  @MinLength(2)
  customer!: string;

  /**
   * Addis Ababa delivery area.
   * @example "Bole"
   */
  @IsIn([...AREAS])
  area!: Area;

  /**
   * Identifier of the restaurant receiving the order.
   * @example 1
   */
  @IsInt()
  @Min(1)
  restaurantId!: number;

  /**
   * At least one selected dish ID and quantity.
   * @example [{"dishId":1,"quantity":2}]
   */
  @ApiProperty({
    type: [OrderLineDto],
    description:
      'At least one dish ID and quantity from the selected restaurant menu.',
    minItems: 1,
    example: [{ dishId: 1, quantity: 2 }],
  })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  lines!: OrderLineDto[];

  /**
   * Payment method; defaults to CASH when omitted.
   * @example "CASH"
   */
  @IsOptional()
  @IsIn([...PAYMENT_METHODS])
  paymentMethod?: PaymentMethod;

  /**
   * Required for TELEBIRR payment; use 09xxxxxxxx or +2519xxxxxxxx format.
   * @example "0912345678"
   */
  @Validate(TelebirrPhoneRequiredConstraint)
  @IsTeleBirrNumber()
  telebirrPhone?: string;
}
