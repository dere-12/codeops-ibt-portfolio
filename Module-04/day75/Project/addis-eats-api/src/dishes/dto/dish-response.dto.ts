import { ApiProperty } from '@nestjs/swagger';
import type { Page } from '../../common/page';
import type { DishResponse } from '../dish.types';

export class DishDto implements DishResponse {
  /**
   * Unique dish identifier.
   * @example 1
   */
  id!: number;

  /**
   * Restaurant that offers this dish.
   * @example 1
   */
  restaurantId!: number;

  /**
   * Dish name.
   * @example "Doro Wat"
   */
  name!: string;

  /**
   * Price in whole santim; 24000 santim equals 240.00 ETB.
   * @example 24000
   */
  priceSantim!: number;

  @ApiProperty({
    nullable: true,
    example: null,
    description: 'Public URL for the full-size image, or null before upload.',
  })
  imageUrl!: string | null;

  @ApiProperty({
    nullable: true,
    example: null,
    description: 'Public URL for the thumbnail, or null before upload.',
  })
  imageThumbUrl!: string | null;
}

export class PagedDishDto implements Page<DishDto> {
  /** Dishes included in this page. */
  @ApiProperty({
    type: [DishDto],
    description: 'Dish records included in this page.',
    example: [
      {
        id: 1,
        restaurantId: 1,
        name: 'Doro Wat',
        priceSantim: 32000,
        imageUrl: null,
        imageThumbUrl: null,
      },
    ],
  })
  items!: DishDto[];

  /**
   * Number of matching dishes before pagination.
   * @example 8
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
