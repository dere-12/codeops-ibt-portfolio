import { Inject, Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Cron } from '@nestjs/schedule';
import type { Queue } from 'bullmq';
import { PinoLogger } from 'nestjs-pino';
import { STORAGE } from '../common/storage/storage.token';
import type { StorageService } from '../common/storage/storage.service';
import { DishesService } from '../dishes/dishes.service';
import {
  NOTIFICATIONS_QUEUE,
  ORPHAN_SWEEP_JOB,
} from '../notifications/notifications.constants';
import { RestaurantsService } from '../restaurants/restaurants.service';

@Injectable()
export class MaintenanceService {
  constructor(
    @InjectQueue(NOTIFICATIONS_QUEUE)
    private readonly notificationsQueue: Queue,
    @Inject(STORAGE) private readonly storage: StorageService,
    private readonly restaurantsService: RestaurantsService,
    private readonly dishesService: DishesService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(MaintenanceService.name);
  }

  @Cron('0 3 * * 0', {
    name: 'sweep-orphans',
    timeZone: 'Africa/Addis_Ababa',
  })
  async scheduleSweep(): Promise<void> {
    const date = this.todayInAddisAbaba();

    try {
      await this.notificationsQueue.add(
        ORPHAN_SWEEP_JOB,
        {},
        { jobId: `sweep-${date}` },
      );

      this.logger.info(
        { jobId: `sweep-${date}` },
        'Weekly orphan-file sweep queued',
      );
    } catch (error) {
      this.logger.error(
        { err: error, date },
        'Could not enqueue the weekly orphan-file sweep',
      );
    }
  }

  async sweepOrphans(): Promise<void> {
    const storedKeys = await this.storage.listKeys();

    const referencedKeys = new Set([
      ...this.restaurantsService.referencedImageKeys(),
      ...this.dishesService.referencedImageKeys(),
    ]);

    const orphanedKeys = storedKeys.filter((key) => !referencedKeys.has(key));

    for (const key of orphanedKeys) {
      await this.storage.delete(key);
    }

    this.logger.info(
      {
        storedFiles: storedKeys.length,
        referencedFiles: referencedKeys.size,
        deletedFiles: orphanedKeys.length,
      },
      'Orphan-file sweep completed',
    );
  }

  private todayInAddisAbaba(): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Addis_Ababa',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());

    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value]),
    );

    return `${values.year}-${values.month}-${values.day}`;
  }
}
