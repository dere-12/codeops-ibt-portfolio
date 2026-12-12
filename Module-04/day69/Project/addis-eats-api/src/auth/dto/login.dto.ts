import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'customer@mesob.test' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'MesobCustomer123!' })
  @IsString()
  password!: string;
}
