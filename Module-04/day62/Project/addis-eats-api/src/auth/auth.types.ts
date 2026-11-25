import type { Request } from 'express';
import type { Role } from '../common/decorators/roles.decorator';

export interface AccessTokenPayload {
  sub: number;
  email: string;
  roles: Role[];
  restaurantId?: number;
}

export interface RefreshTokenPayload {
  sub: number;
}

export interface AuthenticatedUser {
  id: number;
  email: string;
  roles: Role[];
  restaurantId?: number;
}

export type AuthenticatedRequest = Request & {
  user: AuthenticatedUser;
};
