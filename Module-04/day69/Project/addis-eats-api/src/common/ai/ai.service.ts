export interface CompletionInput {
  system: string;
  user: string;
  maxTokens: number;
  temperature?: number;
}

export interface CompletionResult {
  text: string;
  promptTokens: number;
  completionTokens: number;
}

export interface AiService {
  complete(input: CompletionInput): Promise<CompletionResult>;
}

export const MAX_COMPLETION_TOKENS = 200;
