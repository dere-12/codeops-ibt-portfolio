import { Module } from '@nestjs/common';
import { AiModule } from '../common/ai/ai.module';
import { SUPPORT_MESSAGE_REPOSITORY } from './support.tokens';
import { InMemorySupportMessageRepository } from './support.repository';
import { SupportController } from './support.controller';
import { SupportService } from './support.service';

@Module({
  imports: [AiModule],
  controllers: [SupportController],
  providers: [
    SupportService,
    {
      provide: SUPPORT_MESSAGE_REPOSITORY,
      useClass: InMemorySupportMessageRepository,
    },
  ],
})
export class SupportModule {}
