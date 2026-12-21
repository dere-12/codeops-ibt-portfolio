import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'customer@mesob.test' })
  @IsEmail()
  email!: string;

  @ApiProperty({
    example: 'Customer123!',
    description: 'Password for the registered account.',
    writeOnly: true,
  })
  @IsString()
  password!: string;
}
