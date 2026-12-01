import type { Role } from '../common/decorators/roles.decorator';

export interface User {
  readonly id: number;
  email: string;
  passwordHash: string;
  roles: Role[];
  restaurantId?: number;
  refreshHash: string | null;
}

export interface CreateUserInput {
  email: string;
  passwordHash: string;
  roles?: Role[];
}
