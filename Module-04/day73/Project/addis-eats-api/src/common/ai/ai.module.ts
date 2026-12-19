import { Module } from '@nestjs/common';
import { AI_SERVICE } from './ai.tokens';
import { FakeAiService } from './fake-ai.service';

@Module({
  providers: [{ provide: AI_SERVICE, useClass: FakeAiService }],
  exports: [AI_SERVICE],
})
export class AiModule {}
