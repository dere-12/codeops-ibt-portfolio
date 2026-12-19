import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { USER_REPOSITORY } from '../users/user.tokens';
import type { UserRepository } from '../users/users.repository';
import { USERS_SEED } from '../users/users.seed';
import { RESTAURANT_REPOSITORY } from '../restaurants/restaurant.tokens';
import type { RestaurantRepository } from '../restaurants/restaurants.repository';
import { RESTAURANTS_SEED } from '../restaurants/restaurants.seed';
import { DISH_REPOSITORY } from '../dishes/dish.tokens';
import type { DishRepository } from '../dishes/dishes.repository';
import { DISHES_SEED } from '../dishes/dishes.seed';
import { ORDER_REPOSITORY } from '../orders/order.tokens';
import type { OrderRepository } from '../orders/order.repository';
import { ORDERS_SEED } from '../orders/seed-orders';
import { SUPPORT_MESSAGE_REPOSITORY } from '../support/support.tokens';
import type { SupportMessageRepository } from '../support/support.repository';
import { SUPPORT_MESSAGES_SEED } from '../support/support.seed';

async function seed(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    bufferLogs: true,
  });

  try {
    const users = app.get<UserRepository>(USER_REPOSITORY, { strict: false });
    const restaurants = app.get<RestaurantRepository>(RESTAURANT_REPOSITORY, {
      strict: false,
    });
    const dishes = app.get<DishRepository>(DISH_REPOSITORY, {
      strict: false,
    });
    const orders = app.get<OrderRepository>(ORDER_REPOSITORY, {
      strict: false,
    });
    const supportMessages = app.get<SupportMessageRepository>(
      SUPPORT_MESSAGE_REPOSITORY,
      { strict: false },
    );

    for (const user of USERS_SEED) {
      const existingByEmail = users.byEmail(user.email);

      if (existingByEmail && existingByEmail.id !== user.id) {
        throw new Error(
          `Seed email ${user.email} is already assigned to user ${existingByEmail.id}`,
        );
      }

      const existingById = users.byId(user.id);
      users.add({ ...user, refreshHash: existingById?.refreshHash ?? null });
    }

    for (const restaurant of RESTAURANTS_SEED) {
      restaurants.save(restaurant);
    }

    for (const dish of DISHES_SEED) {
      dishes.save(dish);
    }

    for (const order of ORDERS_SEED) {
      orders.add(order);
    }

    for (const message of SUPPORT_MESSAGES_SEED) {
      if (!supportMessages.byId(message.id)) {
        supportMessages.save(message);
      }
    }

    process.stdout.write(
      [
        'Seed completed successfully.',
        `Users: ${USERS_SEED.length}`,
        `Restaurants: ${RESTAURANTS_SEED.length}`,
        `Dishes: ${DISHES_SEED.length}`,
        `Orders: ${ORDERS_SEED.length}`,
        `Support messages: ${SUPPORT_MESSAGES_SEED.length}`,
      ].join('\n') + '\n',
    );
  } finally {
    await app.close();
  }
}

void seed().catch((error: unknown) => {
  const message =
    error instanceof Error ? (error.stack ?? error.message) : String(error);
  process.stderr.write(`Seed failed: ${message}\n`);
  process.exitCode = 1;
});
