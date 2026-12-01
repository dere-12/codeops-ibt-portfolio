import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import type { MailerService, SendMailInput } from './mailer.service';

@Injectable()
export class SmtpMailerService implements MailerService {
  private readonly transport: Transporter;

  constructor(private readonly config: ConfigService) {
    this.transport = nodemailer.createTransport({
      host: this.config.getOrThrow<string>('SMTP_HOST'),
      port: Number(this.config.getOrThrow<string>('SMTP_PORT')),
      secure: true,
      auth: {
        user: this.config.getOrThrow<string>('SMTP_USER'),
        pass: this.config.getOrThrow<string>('SMTP_PASS'),
      },
    });
  }

  async send(input: SendMailInput): Promise<void> {
    await this.transport.sendMail({
      from: this.config.getOrThrow<string>('MAIL_FROM'),
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });
  }
}
