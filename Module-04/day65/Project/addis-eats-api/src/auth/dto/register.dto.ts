import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'customer@mesob.test' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'MesobCustomer123!' })
  @IsString()
  @MinLength(8)
  password!: string;
}
