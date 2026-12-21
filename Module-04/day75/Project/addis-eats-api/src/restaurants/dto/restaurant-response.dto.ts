import { ApiProperty } from '@nestjs/swagger';
import type { Page } from '../../common/page';
import type { Area, RestaurantResponse } from '../restaurant.types';

export class RestaurantDto implements RestaurantResponse {
  /**
   * Unique restaurant identifier.
   * @example 1
   */
  id!: number;

  /**
   * Restaurant name.
   * @example "Mesob House"
   */
  name!: string;

  /**
   * Addis Ababa delivery area.
   * @example "Bole"
   */
  area!: Area;

  /**
   * Whether the restaurant is currently accepting orders.
   * @example true
   */
  isOpen!: boolean;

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

/** A restaurant item may contain only the fields requested through `fields`. */
export class RestaurantListItemDto implements Partial<RestaurantResponse> {
  /**
   * Present when `id` is included in the requested fields.
   * @example 1
   */
  id?: number;

  /**
   * Present when `name` is included in the requested fields.
   * @example "Mesob House"
   */
  name?: string;

  /**
   * Present when `area` is included in the requested fields.
   * @example "Bole"
   */
  area?: Area;

  /**
   * Present when `isOpen` is included in the requested fields.
   * @example true
   */
  isOpen?: boolean;

  @ApiProperty({
    required: false,
    nullable: true,
    example: null,
    description: 'Public URL for the full-size image, when requested.',
  })
  imageUrl?: string | null;

  @ApiProperty({
    required: false,
    nullable: true,
    example: null,
    description: 'Public URL for the thumbnail, when requested.',
  })
  imageThumbUrl?: string | null;
}

export class PagedRestaurantDto implements Page<RestaurantListItemDto> {
  /** Requested restaurant records. Fields depend on the `fields` query parameter. */
  @ApiProperty({
    type: [RestaurantListItemDto],
    description:
      'Restaurant records; each record contains the requested fields.',
    example: [{ id: 1, name: 'Yod Abyssinia', area: 'Bole', isOpen: true }],
  })
  items!: RestaurantListItemDto[];

  /**
   * Number of matching restaurants before pagination.
   * @example 12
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
