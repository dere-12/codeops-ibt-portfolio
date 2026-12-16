import { Injectable } from '@nestjs/common';
import type { SupportMessage, TriageResult } from './support.types';
import { SUPPORT_MESSAGES_SEED } from './support.seed';

export interface SupportMessageRepository {
  save(message: SupportMessage): SupportMessage;
  byId(id: string): SupportMessage | undefined;
  updateTriage(id: string, triage: TriageResult): boolean;
}

@Injectable()
export class InMemorySupportMessageRepository implements SupportMessageRepository {
  private readonly messages = new Map<string, SupportMessage>(
    SUPPORT_MESSAGES_SEED.map((message) => [message.id, message] as const),
  );

  save(message: SupportMessage): SupportMessage {
    this.messages.set(message.id, message);
    return message;
  }

  byId(id: string): SupportMessage | undefined {
    return this.messages.get(id);
  }

  updateTriage(id: string, triage: TriageResult): boolean {
    const message = this.messages.get(id);

    if (!message) {
      return false;
    }

    this.messages.set(id, {
      ...message,
      status: 'CLASSIFIED',
      triage,
    });

    return true;
  }
}
