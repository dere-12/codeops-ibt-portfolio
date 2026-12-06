import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Socket } from 'socket.io';
import type {
  AccessTokenPayload,
  AuthenticatedUser,
} from '../../auth/auth.types';

@Injectable()
export class WsAuthService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async fromHandshake(client: Socket): Promise<AuthenticatedUser | null> {
    const token = client.handshake.auth?.token;

    if (typeof token !== 'string' || token.trim() === '') {
      return null;
    }

    try {
      const payload = await this.jwt.verifyAsync<AccessTokenPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        algorithms: ['HS256'],
        issuer: 'addis-eats',
      });

      if (
        !Number.isInteger(payload.sub) ||
        typeof payload.email !== 'string' ||
        !Array.isArray(payload.roles)
      ) {
        return null;
      }

      return {
        id: payload.sub,
        email: payload.email,
        roles: payload.roles,
        ...(payload.restaurantId !== undefined
          ? { restaurantId: payload.restaurantId }
          : {}),
      };
    } catch {
      return null;
    }
  }
}
