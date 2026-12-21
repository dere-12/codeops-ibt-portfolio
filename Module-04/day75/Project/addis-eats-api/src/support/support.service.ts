import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PinoLogger } from 'nestjs-pino';
import { AI_SERVICE } from '../common/ai/ai.tokens';
import type { AiService } from '../common/ai/ai.service';
import {
  NOTIFICATIONS_QUEUE,
  SUPPORT_TRIAGE_JOB,
} from '../notifications/notifications.constants';
import { ResourceNotFoundError } from '../common/errors/resource-not-found.error';
import { CreateSupportMessageDto } from './dto/create-support-message.dto';
import { SupportMessageAcceptedDto } from './dto/support-message-accepted.dto';
import { SupportMessageStatusDto } from './dto/support-message-status.dto';
import { TriageResultDto } from './dto/triage-result.dto';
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
    @InjectQueue(NOTIFICATIONS_QUEUE)
    private readonly notificationsQueue: Queue,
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

  findOne(id: string): SupportMessageStatusDto {
    const message = this.repository.byId(id);

    if (!message) {
      throw new ResourceNotFoundError('Support message', id);
    }

    return {
      id: message.id,
      status: message.status,
      category: message.triage?.category ?? null,
      urgency: message.triage?.urgency ?? null,
      createdAt: message.createdAt,
    };
  }

  async submit(
    dto: CreateSupportMessageDto,
  ): Promise<SupportMessageAcceptedDto> {
    const message: SupportMessage = {
      id: randomUUID(),
      message: dto.message.trim(),
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    this.repository.save(message);

    try {
      await this.notificationsQueue.add(
        SUPPORT_TRIAGE_JOB,
        { supportMessageId: message.id },
        { jobId: `ai-triage-support-message-${message.id}` },
      );

      this.logger.info(
        { supportMessageId: message.id },
        'Support message triage queued',
      );
    } catch (error) {
      this.logger.error(
        { supportMessageId: message.id, err: error },
        'Could not queue support triage; using the previous in-process fallback',
      );

      void this.classifyMessage(message.id).catch((fallbackError: unknown) => {
        this.logger.error(
          { supportMessageId: message.id, err: fallbackError },
          'In-process support triage fallback failed',
        );
      });
    }

    return {
      id: message.id,
      status: 'PENDING',
      createdAt: message.createdAt,
    };
  }

  async classifyMessage(supportMessageId: string): Promise<void> {
    const message = this.repository.byId(supportMessageId);

    if (!message) {
      throw new Error(
        `Support message ${supportMessageId} was not found in the in-memory repository`,
      );
    }

    const startedAt = Date.now();
    let promptTokens = 0;
    let completionTokens = 0;
    let triage: TriageResult = { ...TRIAGE_FALLBACK };

    try {
      const completion = await this.ai.complete({
        system: this.triageSystemPrompt,
        user: message.message,
        maxTokens: 40,
        temperature: 0,
      });

      promptTokens = completion.promptTokens;
      completionTokens = completion.completionTokens;
      triage = await this.parseAndValidate(completion.text, message.id);
    } catch (error) {
      this.logger.warn(
        { supportMessageId: message.id, err: error },
        'AI support classification failed; fallback result will be stored',
      );
    }

    const updated = this.repository.updateTriage(message.id, triage);

    if (!updated) {
      throw new Error(
        `Could not save triage for support message ${message.id}`,
      );
    }

    this.logger.info(
      {
        supportMessageId: message.id,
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
