import { ApiProperty } from '@nestjs/swagger';
import type { Role } from '../../common/decorators/roles.decorator';

export class UserDto {
  @ApiProperty({ example: 7 })
  id!: number;

  @ApiProperty({ example: 'customer@mesob.test' })
  email!: string;

  @ApiProperty({
    enum: ['customer', 'staff'],
    isArray: true,
    example: ['customer'],
  })
  roles!: Role[];
}

export class TokenPairDto {
  @ApiProperty({ description: 'Short-lived access token.' })
  accessToken!: string;

  @ApiProperty({ description: 'Longer-lived refresh token.' })
  refreshToken!: string;
}
