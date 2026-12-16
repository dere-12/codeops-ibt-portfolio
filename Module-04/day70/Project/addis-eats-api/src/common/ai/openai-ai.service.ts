import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import type {
  AiService,
  CompletionInput,
  CompletionResult,
} from './ai.service';
import { MAX_COMPLETION_TOKENS } from './ai.service';

@Injectable()
export class OpenAiAiService implements AiService {
  private readonly client: OpenAI;
  private readonly model: string;

  constructor(config: ConfigService) {
    this.client = new OpenAI({
      apiKey: config.getOrThrow<string>('OPENAI_API_KEY'),
      timeout: 10_000,
      maxRetries: 2,
    });

    this.model = config.getOrThrow<string>('OPENAI_MODEL');
  }

  async complete(input: CompletionInput): Promise<CompletionResult> {
    const response = await this.client.chat.completions.create({
      model: this.model,
      messages: [
        { role: 'system', content: input.system },
        { role: 'user', content: input.user },
      ],
      temperature: input.temperature ?? 0,
      max_tokens: Math.min(input.maxTokens, MAX_COMPLETION_TOKENS),
    });

    return {
      text: response.choices[0]?.message.content ?? '',
      promptTokens: response.usage?.prompt_tokens ?? 0,
      completionTokens: response.usage?.completion_tokens ?? 0,
    };
  }
}
