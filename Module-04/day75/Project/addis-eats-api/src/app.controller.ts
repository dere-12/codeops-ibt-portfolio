import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Public } from './common/decorators/public.decorator';
import { AppService } from './app.service';

@SkipThrottle({ strict: true })
@ApiTags('system')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the API welcome message' })
  @ApiOkResponse({
    description: 'Welcome message returned',
    schema: { type: 'string', example: 'Hello World!' },
  })
  @ApiUnauthorizedResponse({
    description: 'A valid Bearer access token is required',
  })
  getHello(): string {
    return this.appService.getHello();
  }

  @Public()
  @SkipThrottle({ default: true, strict: true })
  @Get('health')
  @ApiOperation({ summary: 'Check whether the API is responding' })
  @ApiOkResponse({
    description: 'The API is responding',
    schema: {
      type: 'object',
      properties: { ok: { type: 'boolean', example: true } },
    },
  })
  health(): { ok: true } {
    return { ok: true };
  }
}
