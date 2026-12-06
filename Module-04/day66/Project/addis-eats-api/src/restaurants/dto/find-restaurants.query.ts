import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

const RESTAURANT_FIELDS = [
  'id',
  'name',
  'area',
  'isOpen',
  'imageUrl',
  'imageThumbUrl',
] as const;

type RestaurantField = (typeof RESTAURANT_FIELDS)[number];

export class FindRestaurantsQuery {
  /**
   * Filter restaurants by whether they are accepting orders.
   * @example true
   */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean()
  isOpen?: boolean;

  /**
   * Maximum number of restaurants to return (1–50).
   * @example 20
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit = 20;

  /**
   * Number of matching records to skip.
   * @example 0
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset = 0;

  /**
   * Sort by name or area; prefix with '-' for descending order.
   * @example "-name"
   */
  @IsOptional()
  @IsIn(['name', 'area', '-name', '-area'])
  sort: 'name' | 'area' | '-name' | '-area' = 'name';

  /**
   * Comma-separated fields to include in each result.
   * @example "id,name,area,imageThumbUrl"
   */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.split(',') : value,
  )
  @IsArray()
  @IsIn([...RESTAURANT_FIELDS], { each: true })
  fields?: RestaurantField[];
}
