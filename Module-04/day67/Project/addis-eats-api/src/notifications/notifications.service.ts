import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Handlebars from 'handlebars';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { PinoLogger } from 'nestjs-pino';
import { RestaurantsService } from '../restaurants/restaurants.service';
import { UsersService } from '../users/users.service';
import { formatEtb } from '../common/mail/format-etb';
import { MAILER } from '../common/mail/mail.tokens';
import type {
  MailerService,
  SendMailInput,
} from '../common/mail/mailer.service';
import type { Order } from '../orders/order.types';

@Injectable()
export class NotificationsService {
  private readonly sentKeys = new Set<string>();

  constructor(
    @Inject(MAILER) private readonly mailer: MailerService,
    private readonly usersService: UsersService,
    private readonly restaurantsService: RestaurantsService,
    private readonly config: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.logger.setContext(NotificationsService.name);

    Handlebars.registerHelper('formatEtb', (santim: number) =>
      formatEtb(santim),
    );
  }

  async orderPlaced(order: Order): Promise<void> {
    const idempotencyKey = `order-confirmed:${order.id}`;

    if (this.sentKeys.has(idempotencyKey)) {
      return;
    }

    this.sentKeys.add(idempotencyKey);

    try {
      const owner = this.usersService.findById(order.customerId);

      if (!owner) {
        this.logger.error(
          { orderId: order.id, customerId: order.customerId },
          'Cannot send order confirmation: order owner was not found',
        );

        this.sentKeys.delete(idempotencyKey);
        return;
      }

      const restaurant = this.restaurantsService.findOne(order.restaurantId);

      const templatesDirectory = resolve(process.cwd(), 'templates');

      const [header, footer, htmlSource, textSource] = await Promise.all([
        readFile(resolve(templatesDirectory, 'header.hbs'), 'utf8'),
        readFile(resolve(templatesDirectory, 'footer.hbs'), 'utf8'),
        readFile(
          resolve(templatesDirectory, 'order-confirmed.html.hbs'),
          'utf8',
        ),
        readFile(
          resolve(templatesDirectory, 'order-confirmed.txt.hbs'),
          'utf8',
        ),
      ]);

      Handlebars.registerPartial('header', header);
      Handlebars.registerPartial('footer', footer);

      const templateData = {
        customer: order.customer,
        restaurantName: restaurant.name,
        lines: order.dishes,
        totalSantim: order.totalSantim,
        area: order.area,
        id: order.id,
        appUrl: this.config.getOrThrow<string>('APP_URL').replace(/\/$/, ''),
      };

      const html = Handlebars.compile(htmlSource)(templateData);

      const text = Handlebars.compile(textSource, {
        noEscape: true,
      })(templateData);

      const input: SendMailInput = {
        to: owner.email,
        subject: `Order from ${restaurant.name}: ${formatEtb(
          order.totalSantim,
        )}`,
        html,
        text,
        idempotencyKey,
      };

      await this.mailer.send(input);
    } catch (error) {
      this.sentKeys.delete(idempotencyKey);

      this.logger.error(
        { orderId: order.id, err: error },
        'Order confirmation email failed',
      );
    }
  }
}
