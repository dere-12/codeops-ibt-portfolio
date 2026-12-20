import { ApiProperty } from '@nestjs/swagger';
import type { Role } from '../../common/decorators/roles.decorator';

export class UserDto {
  @ApiProperty({ example: 7 })
  id!: number;

  @ApiProperty({ example: 'customer@mesob.test' })
  email!: string;

  @ApiProperty({
    enum: ['customer', 'courier', 'restaurant', 'staff'],
    isArray: true,
    example: ['customer'],
  })
  roles!: Role[];

  @ApiProperty({ required: false, example: 1 })
  restaurantId?: number;
}

export class TokenPairDto {
  @ApiProperty({
    description: 'Short-lived access token. Send it as a Bearer token.',
    example: 'example-access-token',
  })
  accessToken!: string;

  @ApiProperty({
    description: 'Refresh token used to obtain a new token pair.',
    example: 'example-refresh-token',
  })
  refreshToken!: string;
}
