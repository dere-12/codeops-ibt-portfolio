import {
  Inject,
  Injectable,
  Logger,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { EventEmitter2 } from '@nestjs/event-emitter';
import sharp from 'sharp';
import { ResourceNotFoundError } from '../common/errors/resource-not-found.error';
import { DISH_UPDATED_EVENT } from '../shared/events';
import type { DishUpdatedEvent } from '../shared/events';
import type { Page } from '../common/page';
import { STORAGE } from '../common/storage/storage.token';
import { ALLOWED_IMAGE_MIME_TYPES } from '../common/storage/upload.constants';
import type { StorageService } from '../common/storage/storage.service';
import { RESTAURANT_REPOSITORY } from '../restaurants/restaurant.tokens';
import type { RestaurantRepository } from '../restaurants/restaurants.repository';
import { DISH_REPOSITORY } from './dish.tokens';
import type {
  CreateDishInput,
  Dish,
  DishResponse,
  UpdateDishInput,
} from './dish.types';
import type { DishRepository } from './dishes.repository';

@Injectable()
export class DishesService {
  private readonly logger = new Logger(DishesService.name);

  constructor(
    @Inject(DISH_REPOSITORY)
    private readonly dishRepository: DishRepository,
    @Inject(RESTAURANT_REPOSITORY)
    private readonly restaurantRepository: RestaurantRepository,
    @Inject(STORAGE)
    private readonly storage: StorageService,
    private readonly events: EventEmitter2,
  ) {}

  findAll(restaurantId?: number): Page<DishResponse> {
    let dishes = this.dishRepository.all();

    if (restaurantId !== undefined) {
      dishes = dishes.filter((dish) => dish.restaurantId === restaurantId);
    }

    const limit = 20;
    const offset = 0;

    return {
      items: dishes
        .slice(offset, offset + limit)
        .map((dish) => this.toResponse(dish)),
      total: dishes.length,
      limit,
      offset,
    };
  }

  findByRestaurant(
    restaurantId: number,
    limit = 20,
    offset = 0,
  ): Page<DishResponse> {
    const dishes = this.dishRepository
      .all()
      .filter((dish) => dish.restaurantId === restaurantId);

    return {
      items: dishes
        .slice(offset, offset + limit)
        .map((dish) => this.toResponse(dish)),
      total: dishes.length,
      limit,
      offset,
    };
  }

  findOne(id: number): DishResponse {
    return this.toResponse(this.findDish(id));
  }

  referencedImageKeys(): string[] {
    return this.dishRepository
      .all()
      .flatMap((dish) =>
        [dish.imageKey, dish.imageThumbKey].filter(
          (key): key is string => key !== undefined,
        ),
      );
  }

  findByIds(ids: number[]): Dish[] {
    const requestedIds = new Set(ids);

    return this.dishRepository
      .all()
      .filter((dish) => requestedIds.has(dish.id));
  }

  create(input: CreateDishInput): DishResponse {
    const restaurant = this.restaurantRepository.byId(input.restaurantId);

    if (!restaurant) {
      throw new ResourceNotFoundError('Restaurant', input.restaurantId);
    }

    const id =
      Math.max(0, ...this.dishRepository.all().map((dish) => dish.id)) + 1;

    const dish: Dish = {
      id,
      restaurantId: input.restaurantId,
      name: input.name,
      priceSantim: input.priceSantim,
    };

    return this.toResponse(this.dishRepository.save(dish));
  }

  update(id: number, input: UpdateDishInput): DishResponse {
    const dish = this.findDish(id);

    const updatedDish: Dish = {
      ...dish,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.priceSantim !== undefined
        ? { priceSantim: input.priceSantim }
        : {}),
    };

    const savedDish = this.dishRepository.save(updatedDish);
    const response = this.toResponse(savedDish);

    const dishChanged =
      savedDish.name !== dish.name ||
      savedDish.priceSantim !== dish.priceSantim;

    if (dishChanged) {
      const event: DishUpdatedEvent = {
        dishId: savedDish.id,
        restaurantId: savedDish.restaurantId,
        name: savedDish.name,
        priceSantim: savedDish.priceSantim,
        at: new Date().toISOString(),
      };

      this.events.emit(DISH_UPDATED_EVENT, event);
    }

    return response;
  }

  async setImage(id: number, file: Express.Multer.File): Promise<DishResponse> {
    const dish = this.findDish(id);

    const { fileTypeFromBuffer } = await import('file-type');
    const detected = await fileTypeFromBuffer(file.buffer);

    if (
      !detected ||
      !ALLOWED_IMAGE_MIME_TYPES.some((mime) => mime === detected.mime)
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
    const imageKey = `dishes/${imageId}.webp`;
    const imageThumbKey = `dishes/${imageId}-thumb.webp`;

    const newKeys: string[] = [];

    let savedDish: Dish;

    try {
      await this.storage.put(imageKey, fullImage, 'image/webp');
      newKeys.push(imageKey);

      await this.storage.put(imageThumbKey, thumbnail, 'image/webp');
      newKeys.push(imageThumbKey);

      savedDish = this.dishRepository.save({
        ...dish,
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

    await this.deleteFilesBestEffort([dish.imageKey, dish.imageThumbKey]);

    return this.toResponse(savedDish);
  }

  private findDish(id: number): Dish {
    const dish = this.dishRepository.byId(id);

    if (!dish) {
      throw new ResourceNotFoundError('Dish', id);
    }

    return dish;
  }

  private toResponse(dish: Dish): DishResponse {
    return {
      id: dish.id,
      restaurantId: dish.restaurantId,
      name: dish.name,
      priceSantim: dish.priceSantim,
      imageUrl: dish.imageKey ? this.storage.urlFor(dish.imageKey) : null,
      imageThumbUrl: dish.imageThumbKey
        ? this.storage.urlFor(dish.imageThumbKey)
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
