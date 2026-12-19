import { Inject, Injectable } from '@nestjs/common';
import { USER_REPOSITORY } from './user.tokens';
import type { UserRepository } from './users.repository';
import type { CreateUserInput, User } from './user.types';

@Injectable()
export class UsersService {
  constructor(
    @Inject(USER_REPOSITORY)
    private readonly repository: UserRepository,
  ) {}

  findById(id: number): User | undefined {
    return this.repository.byId(id);
  }

  findByEmail(email: string): User | undefined {
    return this.repository.byEmail(email);
  }

  create(input: CreateUserInput): User {
    const id = Math.max(0, ...this.repository.all().map((user) => user.id)) + 1;

    const user: User = {
      id,
      email: input.email,
      passwordHash: input.passwordHash,
      roles: input.roles ?? ['customer'],
      refreshHash: null,
    };

    this.repository.add(user);
    return user;
  }

  setRefreshHash(id: number, refreshHash: string | null): void {
    const user = this.findById(id);

    if (user) {
      this.repository.add({ ...user, refreshHash });
    }
  }
}
