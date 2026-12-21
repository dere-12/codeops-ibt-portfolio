import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { Public } from '../common/decorators/public.decorator';
import { AuthService } from './auth.service';
import type { AuthenticatedRequest } from './auth.types';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { TokenPairDto, UserDto } from './dto/auth-response.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle({ strict: { ttl: 3_600_000, limit: 3 } })
  @Post('register')
  @ApiOperation({ summary: 'Register a customer account' })
  @ApiCreatedResponse({
    type: UserDto,
    description: 'Customer account created.',
  })
  @ApiBadRequestResponse({
    description: 'Registration data failed validation.',
  })
  @ApiConflictResponse({
    description: 'The email is already registered.',
  })
  @ApiTooManyRequestsResponse({
    description: 'Registration rate limit exceeded.',
  })
  register(@Body() dto: RegisterDto): Promise<UserDto> {
    return this.authService.register(dto);
  }

  @Public()
  @Throttle({ strict: { ttl: 900_000, limit: 5 } })
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Authenticate and receive an access/refresh token pair',
  })
  @ApiOkResponse({
    type: TokenPairDto,
    description: 'Authentication succeeded.',
  })
  @ApiBadRequestResponse({
    description: 'Login data failed validation.',
  })
  @ApiUnauthorizedResponse({
    description: 'Invalid credentials.',
  })
  @ApiTooManyRequestsResponse({
    description: 'Login rate limit exceeded.',
  })
  login(@Body() dto: LoginDto): Promise<TokenPairDto> {
    return this.authService.login(dto);
  }

  @Public()
  @Throttle({ strict: { ttl: 900_000, limit: 5 } })
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate the access and refresh token pair' })
  @ApiOkResponse({
    type: TokenPairDto,
    description: 'Token pair rotated.',
  })
  @ApiBadRequestResponse({
    description: 'Refresh-token data failed validation.',
  })
  @ApiUnauthorizedResponse({
    description: 'Invalid refresh token.',
  })
  @ApiTooManyRequestsResponse({
    description: 'Refresh rate limit exceeded.',
  })
  refresh(@Body() dto: RefreshTokenDto): Promise<TokenPairDto> {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Revoke the current user refresh-token session' })
  @ApiResponse({
    status: 204,
    description: 'Refresh-token session revoked.',
  })
  @ApiUnauthorizedResponse({
    description: 'A valid Bearer access token is required.',
  })
  async logout(@Req() request: AuthenticatedRequest): Promise<void> {
    await this.authService.logout(request.user.id);
  }

  @SkipThrottle({ strict: true })
  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Return the authenticated user' })
  @ApiOkResponse({
    type: UserDto,
    description: 'Authenticated user information.',
  })
  @ApiUnauthorizedResponse({
    description: 'A valid Bearer access token is required.',
  })
  me(@Req() request: AuthenticatedRequest): AuthenticatedRequest['user'] {
    return request.user;
  }
}
