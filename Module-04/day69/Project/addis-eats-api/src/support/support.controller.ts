import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { CreateSupportMessageDto } from './dto/create-support-message.dto';
import { SupportMessageAcceptedDto } from './dto/support-message-accepted.dto';
import { SupportMessageStatusDto } from './dto/support-message-status.dto';
import { SupportService } from './support.service';

@ApiTags('support')
@Controller('support-messages')
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

  @Public()
  @SkipThrottle({ strict: true })
  @Get(':id')
  @ApiOperation({ summary: 'Get the status of a submitted support message' })
  @ApiOkResponse({
    type: SupportMessageStatusDto,
    description: 'Current classification status and result',
  })
  @ApiBadRequestResponse({ description: 'The message ID must be a UUID' })
  @ApiNotFoundResponse({ description: 'The support message does not exist' })
  getStatus(@Param('id', ParseUUIDPipe) id: string): SupportMessageStatusDto {
    return this.supportService.findOne(id);
  }

  @Public()
  @Post()
  @ApiOperation({
    summary: 'Submit a customer support message for background classification',
  })
  @ApiCreatedResponse({
    type: SupportMessageAcceptedDto,
    description:
      'Message accepted. Classification runs after the HTTP response is returned.',
  })
  @ApiBadRequestResponse({
    description:
      'The message is invalid or includes fields other than message.',
  })
  submit(
    @Body() dto: CreateSupportMessageDto,
  ): Promise<SupportMessageAcceptedDto> {
    return this.supportService.submit(dto);
  }
}
