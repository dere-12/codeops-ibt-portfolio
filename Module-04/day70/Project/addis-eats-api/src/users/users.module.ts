import { Module } from '@nestjs/common';
import { USER_REPOSITORY } from './user.tokens';
import { InMemoryUserRepository } from './users.repository';
import { UsersService } from './users.service';

@Module({
  providers: [
    UsersService,
    {
      provide: USER_REPOSITORY,
      useClass: InMemoryUserRepository,
    },
  ],
  exports: [UsersService],
})
export class UsersModule {}
