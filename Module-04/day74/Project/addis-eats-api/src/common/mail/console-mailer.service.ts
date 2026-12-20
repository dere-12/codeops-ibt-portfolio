import { Injectable, Logger } from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { MailerService, SendMailInput } from './mailer.service';

@Injectable()
export class ConsoleMailerService implements MailerService {
  private readonly logger = new Logger('Mail');

  async send(input: SendMailInput): Promise<void> {
    const outputDirectory = resolve(process.cwd(), 'tmp', 'mail');

    await mkdir(outputDirectory, { recursive: true });

    const filePath = resolve(outputDirectory, `${Date.now()}.html`);

    await writeFile(filePath, input.html, 'utf8');

    this.logger.log(`Saved development email HTML to ${filePath}`);
  }
}
