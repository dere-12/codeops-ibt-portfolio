import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({
    description: 'The refresh token returned by login or refresh.',
    example: 'example-refresh-token',
    writeOnly: true,
  })
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}
