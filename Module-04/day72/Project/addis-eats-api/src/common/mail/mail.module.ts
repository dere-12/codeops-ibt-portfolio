import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ConsoleMailerService } from './console-mailer.service';
import { MAILER } from './mail.tokens';
import { SmtpMailerService } from './smtp-mailer.service';
import type { MailerService } from './mailer.service';

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: MAILER,
      useFactory: (config: ConfigService): MailerService => {
        return config.get<string>('NODE_ENV') === 'production'
          ? new SmtpMailerService(config)
          : new ConsoleMailerService();
      },
      inject: [ConfigService],
    },
  ],
  exports: [MAILER],
})
export class MailModule {}
