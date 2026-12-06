import { Logger, UsePipes, ValidationPipe } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import type { AuthenticatedUser } from '../auth/auth.types';
import { Public } from '../common/decorators/public.decorator';
import { OrderPolicy } from '../common/policies/order.policy';
import { WsAuthService } from '../common/ws/ws-auth.service';
import type { OrderCancelledEvent, OrderStatusEvent } from '../shared/events';
import { ORDER_EVENTS, ORDER_STATUS_CHANGED_EVENT } from '../shared/events';
import type { WatchOrderDto } from './dto/watch-order.dto';
import { OrderNotFoundError } from './order.errors';
import type { Order } from './order.types';
import { OrdersService } from './orders.service';

interface OrdersSocketData {
  user?: AuthenticatedUser;
  authentication?: Promise<AuthenticatedUser | null>;
}

type OrdersSocket = Socket & {
  data: Socket['data'] & OrdersSocketData;
};

function isAllowedOrigin(origin: string | undefined): boolean {
  if (origin === undefined) {
    return true;
  }

  const configuredOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value.length > 0);

  if (process.env.NODE_ENV !== 'production') {
    const port = process.env.PORT ?? '3000';
    configuredOrigins.push(
      `http://localhost:${port}`,
      `http://127.0.0.1:${port}`,
    );
  }

  return configuredOrigins.includes(origin);
}

@WebSocketGateway({
  namespace: '/orders',
  cors: {
    origin: (origin, callback) => {
      const allowed = isAllowedOrigin(origin);
      callback(
        allowed ? null : new Error('Origin not allowed by WebSocket CORS'),
        allowed,
      );
    },
    credentials: false,
  },
})
@Public()
@SkipThrottle({ default: true, strict: true })
export class OrdersGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  private readonly server!: Namespace;

  private readonly logger = new Logger(OrdersGateway.name);

  constructor(
    private readonly auth: WsAuthService,
    private readonly orders: OrdersService,
    private readonly policy: OrderPolicy,
  ) {}

  async handleConnection(client: OrdersSocket): Promise<void> {
    const authentication = this.auth.fromHandshake(client);
    client.data.authentication = authentication;

    const user = await authentication;

    if (!user) {
      this.logger.warn(`rejected unauthenticated socket=${client.id}`);
      client.disconnect(true);
      return;
    }

    client.data.user = user;

    await client.join(`user:${user.id}`);

    if (user.roles.includes('restaurant') && user.restaurantId !== undefined) {
      await client.join(`restaurant:${user.restaurantId}`);
    }

    this.logger.log(`connected user=${user.id} socket=${client.id}`);
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`disconnected socket=${client.id}`);
  }

  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  )
  @SubscribeMessage('watchOrder')
  async watchOrder(
    @ConnectedSocket() client: OrdersSocket,
    @MessageBody() body: WatchOrderDto,
  ): Promise<{ event: string; data: { orderId: number } }> {
    const user = await this.getAuthenticatedUser(client);

    let order: Order;

    try {
      order = this.orders.findOne(body.orderId);
    } catch (error) {
      if (error instanceof OrderNotFoundError) {
        throw new WsException('Not found');
      }

      throw error;
    }

    if (!this.policy.can(user, 'read', order)) {
      throw new WsException('Not found');
    }

    await client.join(`order:${order.id}`);

    return {
      event: 'watching',
      data: { orderId: order.id },
    };
  }

  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
    }),
  )
  @SubscribeMessage('unwatchOrder')
  async unwatchOrder(
    @ConnectedSocket() client: OrdersSocket,
    @MessageBody() body: WatchOrderDto,
  ): Promise<{ event: string; data: { orderId: number } }> {
    await this.getAuthenticatedUser(client);
    await client.leave(`order:${body.orderId}`);

    return {
      event: 'unwatching',
      data: { orderId: body.orderId },
    };
  }

  @OnEvent(ORDER_STATUS_CHANGED_EVENT)
  handleOrderStatusChanged(event: OrderStatusEvent): void {
    const room = `order:${event.orderId}`;

    if (event.status === 'CANCELLED') {
      const cancelledEvent: OrderCancelledEvent = {
        orderId: event.orderId,
        at: event.at,
      };

      this.server.to(room).emit(ORDER_EVENTS.cancelled, cancelledEvent);
      return;
    }

    this.server.to(room).emit(ORDER_EVENTS.status, event);
  }

  private async getAuthenticatedUser(
    client: OrdersSocket,
  ): Promise<AuthenticatedUser> {
    const user =
      client.data.user ??
      (client.data.authentication ? await client.data.authentication : null);

    if (!user) {
      client.disconnect(true);
      throw new WsException('Unauthorized');
    }

    client.data.user = user;
    return user;
  }
}
