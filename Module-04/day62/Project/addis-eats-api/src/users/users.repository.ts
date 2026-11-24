import { Injectable } from '@nestjs/common';
import type { User } from './user.types';
import { USERS_SEED } from './users.seed';

export interface UserRepository {
  all(): User[];
  byId(id: number): User | undefined;
  byEmail(email: string): User | undefined;
  add(user: User): void;
}

@Injectable()
export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<number, User>(
    USERS_SEED.map((user) => [user.id, user] as const),
  );

  all(): User[] {
    return [...this.users.values()];
  }

  byId(id: number): User | undefined {
    return this.users.get(id);
  }

  byEmail(email: string): User | undefined {
    return this.all().find((user) => user.email === email);
  }

  add(user: User): void {
    this.users.set(user.id, user);
  }
}
