import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { PinoLogger } from 'nestjs-pino';
import type { NotificationsService } from '../notifications/notifications.service';
import { LocalStorageService } from '../common/storage/local-storage.service';
import {
  InMemoryOrderRepository,
  OrderNotFoundError,
  OrdersService,
} from './index';
import { InMemoryDishRepository } from '../dishes/dishes.repository';
import { DishesService } from '../dishes/dishes.service';
import { InMemoryRestaurantRepository } from '../restaurants/restaurants.repository';
import { RestaurantsService } from '../restaurants/restaurants.service';

let loggerContext = 'scratch-main';

const scratchLogger = {
  setContext(context: string): void {
    loggerContext = context;
  },

  info(fields: Record<string, unknown>, message: string): void {
    console.log(
      JSON.stringify({
        level: 'info',
        ...fields,
        context: loggerContext,
        msg: message,
      }),
    );
  },
} as unknown as PinoLogger;

const orderRepository = new InMemoryOrderRepository();
const restaurantRepository = new InMemoryRestaurantRepository();

const configService = new ConfigService({
  UPLOAD_DIR: process.env.UPLOAD_DIR ?? './uploads',
});

const storageService = new LocalStorageService(configService);

const restaurantsService = new RestaurantsService(
  restaurantRepository,
  storageService,
);

const dishesService = new DishesService(
  new InMemoryDishRepository(),
  restaurantRepository,
  storageService,
);

const scratchNotifications = {
  orderPlaced: async (): Promise<void> => {
    console.log('[MAIL] skipped in scratch-main');
  },
} as unknown as NotificationsService;

const scratchEvents = new EventEmitter2();

const ordersService = new OrdersService(
  orderRepository,
  restaurantsService,
  dishesService,
  scratchLogger,
  scratchNotifications,
  scratchEvents,
);

const order = ordersService.findOne(1);
console.log('Found order:', order);

const customerNames: string[] = ordersService.summarise('customer');
console.log('Customer names:', customerNames);

const orderIds: number[] = ordersService.summarise('id');
console.log('Order IDs:', orderIds);

const fees = ordersService.feesByArea();
console.log('Delivery fee for Bole:', fees.Bole);

try {
  ordersService.findOne(999);
} catch (error) {
  if (error instanceof OrderNotFoundError) {
    console.error(error.message);
    console.error('Missing order ID:', error.id);
  } else if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(String(error));
  }
}
