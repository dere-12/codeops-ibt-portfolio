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
import type { Order, OrderStatus } from '../orders/order.types';

@Injectable()
export class NotificationsService {
  private readonly fallbackSentKeys = new Set<string>();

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

  async sendOrderConfirmation(order: Order): Promise<void> {
    const owner = this.usersService.findById(order.customerId);

    if (!owner) {
      throw new Error(
        `Cannot send order confirmation: customer ${order.customerId} was not found`,
      );
    }

    const restaurant = this.restaurantsService.findOne(order.restaurantId);
    const templatesDirectory = resolve(process.cwd(), 'templates');

    const [header, footer, htmlSource, textSource] = await Promise.all([
      readFile(resolve(templatesDirectory, 'header.hbs'), 'utf8'),
      readFile(resolve(templatesDirectory, 'footer.hbs'), 'utf8'),
      readFile(resolve(templatesDirectory, 'order-confirmed.html.hbs'), 'utf8'),
      readFile(resolve(templatesDirectory, 'order-confirmed.txt.hbs'), 'utf8'),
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
      subject: `Order from ${restaurant.name}: ${formatEtb(order.totalSantim)}`,
      html,
      text,
      idempotencyKey: `order-confirmed-${order.id}`,
    };

    await this.mailer.send(input);
  }

  async sendOrderStatusUpdate(
    order: Order,
    status: OrderStatus,
  ): Promise<void> {
    const owner = this.usersService.findById(order.customerId);

    if (!owner) {
      throw new Error(
        `Cannot send order status update: customer ${order.customerId} was not found`,
      );
    }

    const restaurant = this.restaurantsService.findOne(order.restaurantId);

    const templateData = {
      customer: order.customer,
      orderId: order.id,
      restaurantName: restaurant.name,
      status,
    };

    const html = Handlebars.compile(
      '<p>Hello {{customer}},</p><p>Your order <strong>#{{orderId}}</strong> from <strong>{{restaurantName}}</strong> is now <strong>{{status}}</strong>.</p>',
    )(templateData);

    const text =
      `Hello ${order.customer}, your order #${order.id} from ` +
      `${restaurant.name} is now ${status}.`;

    await this.mailer.send({
      to: owner.email,
      subject: `Order #${order.id} status: ${status}`,
      html,
      text,
      idempotencyKey: `order-status-${order.id}-${status}`,
    });
  }

  async orderPlaced(order: Order, reqId?: string): Promise<void> {
    const idempotencyKey = `order-confirmed:${order.id}`;

    if (this.fallbackSentKeys.has(idempotencyKey)) {
      return;
    }

    this.fallbackSentKeys.add(idempotencyKey);

    try {
      await this.sendOrderConfirmation(order);
    } catch (error) {
      this.fallbackSentKeys.delete(idempotencyKey);

      this.logger.error(
        {
          ...(reqId ? { reqId } : {}),
          orderId: order.id,
          errorName: error instanceof Error ? error.name : 'UnknownError',
        },
        'Order confirmation email fallback failed',
      );
    }
  }
}
