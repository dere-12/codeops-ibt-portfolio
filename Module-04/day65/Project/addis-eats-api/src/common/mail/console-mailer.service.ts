import { Injectable, Logger } from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { MailerService, SendMailInput } from './mailer.service';

function maskEmail(email: string): string {
  const separator = email.indexOf('@');

  if (separator <= 0 || separator === email.length - 1) {
    return '***';
  }

  const localPart = email.slice(0, separator);
  const domain = email.slice(separator + 1);
  const visiblePart = localPart.slice(0, 3);

  return `${visiblePart}***@${domain}`;
}

@Injectable()
export class ConsoleMailerService implements MailerService {
  private readonly logger = new Logger('Mail');

  async send(input: SendMailInput): Promise<void> {
    this.logger.log(`to=${maskEmail(input.to)} subject="${input.subject}"`);

    const outputDirectory = resolve(process.cwd(), 'tmp', 'mail');
    await mkdir(outputDirectory, { recursive: true });

    const filePath = resolve(outputDirectory, `${Date.now()}.html`);
    await writeFile(filePath, input.html, 'utf8');

    this.logger.log(`Saved email HTML to ${filePath}`);
  }
}
