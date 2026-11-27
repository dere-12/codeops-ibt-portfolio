export const AREAS = ['Bole', 'Kazanchis', 'Piassa', 'Megenagna'] as const;

export type Area = (typeof AREAS)[number];

export interface Restaurant {
  readonly id: number;
  name: string;
  area: Area;
  isOpen: boolean;
  imageKey?: string;
  imageThumbKey?: string;
  imageOriginalName?: string;
  imageMimeType?: string;
  imageSize?: number;
}

export type RestaurantResponse = Omit<
  Restaurant,
  | 'imageKey'
  | 'imageThumbKey'
  | 'imageOriginalName'
  | 'imageMimeType'
  | 'imageSize'
> & {
  imageUrl: string | null;
  imageThumbUrl: string | null;
};

export interface CreateRestaurantInput {
  name: string;
  area: Area;
  isOpen?: boolean;
}

export function isArea(value: string): value is Area {
  return AREAS.some((area) => area === value);
}
