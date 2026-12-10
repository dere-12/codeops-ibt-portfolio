import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { PinoLogger } from 'nestjs-pino';

@Injectable()
export class RedisMarksService implements OnModuleDestroy {
  private readonly client: Redis;

  constructor(
    config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.client = new Redis({
      host: config.get<string>('REDIS_HOST', '127.0.0.1'),
      port: Number(config.get<string>('REDIS_PORT', '6379')),
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });

    this.client.on('error', (error: Error) => {
      this.logger.warn({ err: error }, 'Redis idempotency connection error');
    });
  }

  async has(key: string): Promise<boolean> {
    return (await this.client.get(key)) === 'sent';
  }

  async markSent(key: string): Promise<void> {
    await this.client.set(key, 'sent');
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client.status === 'ready') {
      await this.client.quit();
      return;
    }

    this.client.disconnect();
  }
}
