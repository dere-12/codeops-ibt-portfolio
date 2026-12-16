import { Module } from '@nestjs/common';
import { NotificationsQueueModule } from '../notifications/notifications-queue.module';
import { AiModule } from '../common/ai/ai.module';
import { SUPPORT_MESSAGE_REPOSITORY } from './support.tokens';
import { InMemorySupportMessageRepository } from './support.repository';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';

@Module({
  imports: [AiModule, NotificationsQueueModule],
  controllers: [SupportController],
  providers: [
    SupportService,
    {
      provide: SUPPORT_MESSAGE_REPOSITORY,
      useClass: InMemorySupportMessageRepository,
    },
  ],
  exports: [SupportService],
})
export class SupportModule {}
