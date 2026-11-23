import { IsBoolean, IsIn, IsOptional, IsString, Length } from 'class-validator';
import {
  AREAS,
  type Area,
  type CreateRestaurantInput,
} from '../restaurant.types';

export class CreateRestaurantDto implements CreateRestaurantInput {
  /**
   * Restaurant name, between 2 and 80 characters.
   * @example "Mesob House"
   */
  @IsString()
  @Length(2, 80)
  name!: string;

  /**
   * One of the supported Addis Ababa delivery areas.
   * @example "Bole"
   */
  @IsIn([...AREAS])
  area!: Area;

  /**
   * Whether the restaurant is accepting orders; defaults to true.
   * @example true
   */
  @IsBoolean()
  @IsOptional()
  isOpen?: boolean;
}
