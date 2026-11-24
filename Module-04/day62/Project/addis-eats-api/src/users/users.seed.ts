import type { User } from './user.types';

export const USERS_SEED: User[] = [
  {
    id: 1,
    email: 'customer@mesob.test',
    passwordHash:
      '$argon2id$v=19$m=65536,t=3,p=4$Clrr2G9Yf/4GUJxLercdAQ$+11qcUQeo1xmI0KiYnvM1gHX+vU67nijWxhUklSRpdA',
    roles: ['customer'],
    refreshHash: null,
  },
  {
    id: 2,
    email: 'staff@mesob.test',
    passwordHash:
      '$argon2id$v=19$m=65536,t=3,p=4$iMlRmcK0i/sM3cJnz322MA$v11xZnPkZVqfYmHesUYcKwATDAyr9C421ZGXRKBr7+s',
    roles: ['staff'],
    refreshHash: null,
  },
  {
    id: 3,
    email: 'second.customer@mesob.test',
    passwordHash:
      '$argon2id$v=19$m=65536,t=3,p=4$Sit81NjwSioayyp1RJRabA$LJXePs66vtw+Dwxnhw0/Qgw4XI1A0dyWMs9trmYu/Nk',
    roles: ['customer'],
    refreshHash: null,
  },
];
