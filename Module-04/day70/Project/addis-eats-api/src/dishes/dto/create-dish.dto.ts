import { IsInt, IsString, Min, MinLength } from 'class-validator';
import type { CreateDishInput } from '../dish.types';

export class CreateDishDto implements CreateDishInput {
  /**
   * Identifier of the restaurant offering this dish.
   * @example 1
   */
  @IsInt()
  @Min(1)
  restaurantId!: number;

  /**
   * Dish name, at least two characters.
   * @example "Doro Wat"
   */
  @IsString()
  @MinLength(2)
  name!: string;

  /**
   * Price in whole santim; 24000 santim equals 240.00 ETB.
   * @example 24000
   */
  @IsInt()
  @Min(0)
  priceSantim!: number;
}
