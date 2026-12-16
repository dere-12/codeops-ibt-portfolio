import { Module } from '@nestjs/common';
import { ConsoleMailerService } from './console-mailer.service';
import { MAILER } from './mail.tokens';
import { SmtpMailerService } from './smtp-mailer.service';

@Module({
  providers: [
    {
      provide: MAILER,
      useClass:
        process.env.NODE_ENV === 'production'
          ? SmtpMailerService
          : ConsoleMailerService,
    },
  ],
  exports: [MAILER],
})
export class MailModule {}
