import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    return 'Hello World!';
  }

  // Exercise-only(day59) method/handler for demonstrating the five-second timeout.
  async delay(
    milliseconds: number,
  ): Promise<{ delayMs: number; message: string }> {
    await new Promise<void>((resolve) => setTimeout(resolve, milliseconds));

    return {
      delayMs: milliseconds,
      message: `Finished after ${milliseconds}ms`,
    };
  }
}
