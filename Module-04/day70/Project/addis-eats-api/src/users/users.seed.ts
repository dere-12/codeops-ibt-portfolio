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
    email: 'courier@mesob.test',
    passwordHash:
      '$argon2id$v=19$m=65536,t=3,p=4$hZCaAt7flVfTB6u3M3aiOA$Sn87Nh3pAVHCCWr+EhGA+mgJcB7QGfulVdbEnMgjHeQ',
    roles: ['courier'],
    refreshHash: null,
  },
  {
    id: 4,
    email: 'restaurant@mesob.test',
    passwordHash:
      '$argon2id$v=19$m=65536,t=3,p=4$KPoEK8NG/9pQuJKXcmLByw$f5nES9kQLa1Q1/rVhSaobpSCM1RTlBVpI0LbHGKypVo',
    roles: ['restaurant'],
    restaurantId: 1,
    refreshHash: null,
  },
  {
    id: 5,
    email: 'customer2@mesob.test',
    passwordHash:
      '$argon2id$v=19$m=65536,t=3,p=4$SalXFGo2laN9/h3HyB3cpg$65zsevMP/ZwChVf2e7PisXzvqZ7aXbCXkIZ9tUJeO+c',
    roles: ['customer'],
    refreshHash: null,
  },
];
