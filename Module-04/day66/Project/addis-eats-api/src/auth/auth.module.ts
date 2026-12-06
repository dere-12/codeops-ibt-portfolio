import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [
    UsersModule,
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const accessSecret = config.getOrThrow<string>('JWT_ACCESS_SECRET');
        const refreshSecret = config.getOrThrow<string>('JWT_REFRESH_SECRET');

        if (accessSecret === refreshSecret) {
          throw new Error('JWT access and refresh secrets must be different');
        }

        return {
          secret: accessSecret,
          signOptions: {
            expiresIn: '15m',
            issuer: 'addis-eats',
          },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [JwtModule],
})
export class AuthModule {}
