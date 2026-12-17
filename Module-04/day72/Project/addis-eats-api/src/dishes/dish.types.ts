export interface Dish {
  readonly id: number;
  restaurantId: number;
  name: string;
  priceSantim: number;
  imageKey?: string;
  imageThumbKey?: string;
  imageOriginalName?: string;
  imageMimeType?: string;
  imageSize?: number;
}

export type DishResponse = Omit<
  Dish,
  | 'imageKey'
  | 'imageThumbKey'
  | 'imageOriginalName'
  | 'imageMimeType'
  | 'imageSize'
> & {
  imageUrl: string | null;
  imageThumbUrl: string | null;
};

export interface CreateDishInput {
  restaurantId: number;
  name: string;
  priceSantim: number;
}

export interface UpdateDishInput {
  name?: string;
  priceSantim?: number;
}
