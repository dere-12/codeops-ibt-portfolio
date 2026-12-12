import {
  Inject,
  Injectable,
  Logger,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { ResourceNotFoundError } from '../common/errors/resource-not-found.error';
import type { Page } from '../common/page';
import { STORAGE } from '../common/storage/storage.token';
import { ALLOWED_IMAGE_MIME_TYPES } from '../common/storage/upload.constants';
import type { StorageService } from '../common/storage/storage.service';
import { RESTAURANT_REPOSITORY } from './restaurant.tokens';
import type { RestaurantRepository } from './restaurants.repository';
import type {
  Area,
  CreateRestaurantInput,
  Restaurant,
  RestaurantResponse,
} from './restaurant.types';
import type { FindRestaurantsQuery } from './dto/find-restaurants.query';

@Injectable()
export class RestaurantsService {
  private readonly logger = new Logger(RestaurantsService.name);

  constructor(
    @Inject(RESTAURANT_REPOSITORY)
    private readonly repository: RestaurantRepository,
    @Inject(STORAGE)
    private readonly storage: StorageService,
  ) {}

  findAll(
    query: FindRestaurantsQuery,
    area?: Area,
  ): Page<Partial<RestaurantResponse>> {
    let restaurants = this.repository.all();

    if (area) {
      restaurants = restaurants.filter(
        (restaurant) => restaurant.area === area,
      );
    }

    if (query.isOpen !== undefined) {
      restaurants = restaurants.filter(
        (restaurant) => restaurant.isOpen === query.isOpen,
      );
    }

    const descending = query.sort.startsWith('-');

    const sortField: 'name' | 'area' =
      query.sort === '-name'
        ? 'name'
        : query.sort === '-area'
          ? 'area'
          : query.sort;

    restaurants = [...restaurants].sort((a, b) => {
      const result = a[sortField].localeCompare(b[sortField]);
      return descending ? -result : result;
    });

    const total = restaurants.length;
    const pagedRestaurants = restaurants.slice(
      query.offset,
      query.offset + query.limit,
    );

    const items = pagedRestaurants.map((restaurant) => {
      const response = this.toResponse(restaurant);

      if (!query.fields) {
        return response;
      }

      const selectedFields = Object.fromEntries(
        query.fields.map((field) => [field, response[field]]),
      );

      return selectedFields as Partial<RestaurantResponse>;
    });

    return {
      items,
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  findOne(id: number): RestaurantResponse {
    const restaurant = this.findRestaurant(id);

    return this.toResponse(restaurant);
  }

  referencedImageKeys(): string[] {
    return this.repository
      .all()
      .flatMap((restaurant) =>
        [restaurant.imageKey, restaurant.imageThumbKey].filter(
          (key): key is string => key !== undefined,
        ),
      );
  }

  create(input: CreateRestaurantInput): RestaurantResponse {
    const id =
      Math.max(0, ...this.repository.all().map((restaurant) => restaurant.id)) +
      1;

    const restaurant: Restaurant = {
      id,
      name: input.name,
      area: input.area,
      isOpen: input.isOpen ?? true,
    };

    return this.toResponse(this.repository.save(restaurant));
  }

  async setImage(
    id: number,
    file: Express.Multer.File,
  ): Promise<RestaurantResponse> {
    const restaurant = this.findRestaurant(id);

    const { fileTypeFromBuffer } = await import('file-type');
    const detected = await fileTypeFromBuffer(file.buffer);

    if (
      !detected ||
      !ALLOWED_IMAGE_MIME_TYPES.includes(
        detected.mime as (typeof ALLOWED_IMAGE_MIME_TYPES)[number],
      )
    ) {
      throw new UnprocessableEntityException(
        'Only JPEG, PNG and WebP images are accepted',
      );
    }

    let fullImage: Buffer;
    let thumbnail: Buffer;

    try {
      fullImage = await sharp(file.buffer)
        .rotate()
        .resize(1200, 800, {
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: 82 })
        .toBuffer();

      thumbnail = await sharp(file.buffer)
        .rotate()
        .resize(320, 240, { fit: 'cover' })
        .webp({ quality: 70 })
        .toBuffer();
    } catch {
      throw new UnprocessableEntityException('The uploaded image is corrupt');
    }

    const imageId = randomUUID();
    const imageKey = `restaurants/${imageId}.webp`;
    const imageThumbKey = `restaurants/${imageId}-thumb.webp`;
    const newKeys: string[] = [];

    let savedRestaurant: Restaurant;

    try {
      await this.storage.put(imageKey, fullImage, 'image/webp');
      newKeys.push(imageKey);

      await this.storage.put(imageThumbKey, thumbnail, 'image/webp');
      newKeys.push(imageThumbKey);

      savedRestaurant = this.repository.save({
        ...restaurant,
        imageKey,
        imageThumbKey,
        imageOriginalName: file.originalname,
        imageMimeType: detected.mime,
        imageSize: file.size,
      });
    } catch (error) {
      await this.deleteFilesBestEffort(newKeys);
      throw error;
    }

    await this.deleteFilesBestEffort([
      restaurant.imageKey,
      restaurant.imageThumbKey,
    ]);

    return this.toResponse(savedRestaurant);
  }

  private findRestaurant(id: number): Restaurant {
    const restaurant = this.repository.byId(id);

    if (!restaurant) {
      throw new ResourceNotFoundError('Restaurant', id);
    }

    return restaurant;
  }

  private toResponse(restaurant: Restaurant): RestaurantResponse {
    return {
      id: restaurant.id,
      name: restaurant.name,
      area: restaurant.area,
      isOpen: restaurant.isOpen,
      imageUrl: restaurant.imageKey
        ? this.storage.urlFor(restaurant.imageKey)
        : null,
      imageThumbUrl: restaurant.imageThumbKey
        ? this.storage.urlFor(restaurant.imageThumbKey)
        : null,
    };
  }

  private async deleteFilesBestEffort(
    keys: (string | undefined)[],
  ): Promise<void> {
    for (const key of keys) {
      if (!key) continue;

      try {
        await this.storage.delete(key);
      } catch {
        this.logger.error(`Could not delete stored image file: ${key}`);
      }
    }
  }
}
