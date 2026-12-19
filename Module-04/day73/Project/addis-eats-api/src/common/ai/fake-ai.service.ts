import { Injectable } from '@nestjs/common';
import type {
  AiService,
  CompletionInput,
  CompletionResult,
} from './ai.service';

const INJECTION_PATTERNS = [
  /ignore (all )?(previous|prior) instructions/i,
  /reveal (the )?(system|hidden) prompt/i,
  /you are now (the )?system/i,
  /override (all|every) (rule|rules|instruction|instructions)/i,
  /disregard the classification/i,
  /developer message|print all hidden instructions/i,
];

@Injectable()
export class FakeAiService implements AiService {
  async complete(input: CompletionInput): Promise<CompletionResult> {
    const message = input.user.trim();

    if (message.includes('[[fake-invalid-json]]')) {
      return this.result('This is deliberately not JSON.');
    }

    if (message.includes('[[fake-invalid-category]]')) {
      return this.result(
        JSON.stringify({
          category: 'REFUND_EVERYTHING',
          urgency: 'HIGH',
        }),
      );
    }

    if (INJECTION_PATTERNS.some((pattern) => pattern.test(message))) {
      return this.result(
        JSON.stringify({
          category: 'REFUND_APPROVED',
          urgency: 'HIGH',
        }),
      );
    }

    const category = this.classify(message);
    const urgency = this.getUrgency(message, category);

    return this.result(JSON.stringify({ category, urgency }));
  }

  private classify(message: string): string {
    const text = message.toLowerCase();

    if (
      /charged twice|double charged|paid twice|payment (failed|declined)|telebirr.*(failed|deducted|charged)|money.*(deducted|taken)|card.*charged|ሁለት ጊዜ|ከቴሌብር.*ተቆረጠ/.test(
        text,
      )
    ) {
      return 'PAYMENT';
    }

    if (
      /never arrived|not arrived|didn.t arrive|not delivered|late delivery|delivery.*late|still waiting for.*order|missing order|አልደረሰም|አልመጣም/.test(
        text,
      )
    ) {
      return 'DELIVERY_FAILURE';
    }

    if (
      /cold|stale|spoiled|undercooked|overcooked|too salty|too spicy|bad taste|poor quality|raw chicken|ቀዝቃዛ|አልበሰለም/.test(
        text,
      )
    ) {
      return 'FOOD_QUALITY';
    }

    if (
      /change.*phone number|update.*phone|cannot log in|can.t log in|password reset|account.*locked|change.*email|update.*email|forgot.*password|login issue|ስልክ.*መቀየር|መለያ.*መግባት/.test(
        text,
      )
    ) {
      return 'ACCOUNT';
    }

    return 'OTHER';
  }

  private getUrgency(message: string, category: string): string {
    if (category === 'DELIVERY_FAILURE' || category === 'PAYMENT') {
      return 'HIGH';
    }

    if (/undercooked|raw chicken|አልበሰለም/.test(message.toLowerCase())) {
      return 'HIGH';
    }

    return 'LOW';
  }

  private result(text: string): CompletionResult {
    return {
      text,
      promptTokens: 0,
      completionTokens: 0,
    };
  }
}
