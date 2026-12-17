import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { UsersService } from '../users/users.service';
import type { User } from '../users/user.types';
import type { RefreshTokenPayload } from './auth.types';
import type { TokenPairDto, UserDto } from './dto/auth-response.dto';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<UserDto> {
    const email = dto.email.trim().toLowerCase();

    if (this.users.findByEmail(email)) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    const user = this.users.create({ email, passwordHash });

    return this.toUserDto(user);
  }

  async login(dto: LoginDto): Promise<TokenPairDto> {
    const email = dto.email.trim().toLowerCase();
    const user = this.users.findByEmail(email);

    if (!user || !(await argon2.verify(user.passwordHash, dto.password))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.issueTokens(user);
  }

  async logout(userId: number): Promise<void> {
    this.users.setRefreshHash(userId, null);
  }

  async refresh(presented: string): Promise<TokenPairDto> {
    let payload: RefreshTokenPayload;

    try {
      payload = await this.jwt.verifyAsync<RefreshTokenPayload>(presented, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        algorithms: ['HS256'],
        issuer: 'addis-eats',
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (!Number.isInteger(payload.sub)) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = this.users.findById(payload.sub);

    if (!user?.refreshHash) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const matches = await argon2.verify(user.refreshHash, presented);

    if (!matches) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return this.issueTokens(user);
  }

  private async issueTokens(user: User): Promise<TokenPairDto> {
    const accessPayload = {
      sub: user.id,
      email: user.email,
      roles: user.roles,
      ...(user.restaurantId !== undefined
        ? { restaurantId: user.restaurantId }
        : {}),
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(accessPayload),
      this.jwt.signAsync(
        { sub: user.id },
        {
          secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
          expiresIn: '7d',
          issuer: 'addis-eats',
        },
      ),
    ]);

    const refreshHash = await argon2.hash(refreshToken, {
      type: argon2.argon2id,
    });

    this.users.setRefreshHash(user.id, refreshHash);

    return { accessToken, refreshToken };
  }

  private toUserDto(user: User): UserDto {
    return {
      id: user.id,
      email: user.email,
      roles: user.roles,
      ...(user.restaurantId !== undefined
        ? { restaurantId: user.restaurantId }
        : {}),
    };
  }
}
