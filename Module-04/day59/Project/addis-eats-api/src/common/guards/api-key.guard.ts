import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const key = req.headers['x-api-key'] as string | undefined;

    if (!key) {
      throw new UnauthorizedException('x-api-key is required');
    }

    if (key !== this.config.get<string>('API_KEY')) {
      throw new ForbiddenException('Invalid API key');
    }

    return true;
  }
}
