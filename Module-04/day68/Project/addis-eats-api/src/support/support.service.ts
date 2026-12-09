import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PinoLogger } from 'nestjs-pino';
import { AI_SERVICE } from '../common/ai/ai.tokens';
import type { AiService } from '../common/ai/ai.service';
import { CreateSupportMessageDto } from './dto/create-support-message.dto';
import { SupportMessageAcceptedDto } from './dto/support-message-accepted.dto';
import { TriageResultDto } from './dto/triage-result.dto';
import {
  SUPPORT_MESSAGE_SUBMITTED_EVENT,
  type SupportMessageSubmittedEvent,
} from './support.events';
import { SUPPORT_MESSAGE_REPOSITORY } from './support.tokens';
import type { SupportMessageRepository } from './support.repository';
import {
  TRIAGE_FALLBACK,
  type SupportMessage,
  type TriageResult,
} from './support.types';

@Injectable()
export class SupportService {
  private readonly triageSystemPrompt: string;

  constructor(
    @Inject(SUPPORT_MESSAGE_REPOSITORY)
    private readonly repository: SupportMessageRepository,
    @Inject(AI_SERVICE) private readonly ai: AiService,
    private readonly events: EventEmitter2,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(SupportService.name);

    this.triageSystemPrompt = readFileSync(
      resolve(process.cwd(), 'prompts/triage.system.md'),
      'utf8',
    );

    if (!this.triageSystemPrompt.trim()) {
      throw new Error('The support triage system prompt is empty');
    }
  }

  submit(dto: CreateSupportMessageDto): SupportMessageAcceptedDto {
    const message: SupportMessage = {
      id: randomUUID(),
      message: dto.message.trim(),
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    this.repository.save(message);
    this.events.emit(SUPPORT_MESSAGE_SUBMITTED_EVENT, {
      id: message.id,
      message: message.message,
    } satisfies SupportMessageSubmittedEvent);

    return {
      id: message.id,
      status: 'PENDING',
      createdAt: message.createdAt,
    };
  }

  @OnEvent(SUPPORT_MESSAGE_SUBMITTED_EVENT)
  async classifySubmittedMessage(
    event: SupportMessageSubmittedEvent,
  ): Promise<void> {
    const startedAt = Date.now();
    let promptTokens = 0;
    let completionTokens = 0;
    let triage: TriageResult = { ...TRIAGE_FALLBACK };

    try {
      const completion = await this.ai.complete({
        system: this.triageSystemPrompt,
        user: event.message,
        maxTokens: 40,
        temperature: 0,
      });

      promptTokens = completion.promptTokens;
      completionTokens = completion.completionTokens;
      triage = await this.parseAndValidate(completion.text, event.id);
    } catch (error) {
      this.logger.warn(
        { supportMessageId: event.id, err: error },
        'AI support classification failed; fallback result will be stored',
      );
    }

    this.repository.updateTriage(event.id, triage);

    this.logger.info(
      {
        supportMessageId: event.id,
        category: triage.category,
        urgency: triage.urgency,
        latencyMs: Date.now() - startedAt,
        promptTokens,
        completionTokens,
      },
      'Support message triage completed',
    );
  }

  private async parseAndValidate(
    responseText: string,
    supportMessageId: string,
  ): Promise<TriageResult> {
    let parsed: unknown;

    try {
      parsed = JSON.parse(responseText);
    } catch {
      this.logger.warn(
        { supportMessageId },
        'AI returned non-JSON output; fallback result will be stored',
      );
      return { ...TRIAGE_FALLBACK };
    }

    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      this.logger.warn(
        { supportMessageId },
        'AI returned an invalid JSON shape; fallback result will be stored',
      );
      return { ...TRIAGE_FALLBACK };
    }

    const dto = plainToInstance(TriageResultDto, parsed);
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    if (errors.length > 0) {
      this.logger.warn(
        { supportMessageId },
        'AI returned a category or urgency outside the allowed values; fallback result will be stored',
      );
      return { ...TRIAGE_FALLBACK };
    }

    return {
      category: dto.category,
      urgency: dto.urgency,
    };
  }
}
