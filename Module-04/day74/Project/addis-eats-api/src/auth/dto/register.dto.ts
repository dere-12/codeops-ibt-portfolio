import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'customer@mesob.test' })
  @IsEmail()
  email!: string;

  @ApiProperty({
    example: 'Customer123!',
    minLength: 8,
    description: 'Password must contain at least 8 characters.',
    writeOnly: true,
  })
  @IsString()
  @MinLength(8)
  password!: string;
}