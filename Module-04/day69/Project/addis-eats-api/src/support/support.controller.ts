import { Body, Controller, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { CreateSupportMessageDto } from './dto/create-support-message.dto';
import { SupportMessageAcceptedDto } from './dto/support-message-accepted.dto';
import { SupportService } from './support.service';

@ApiTags('support')
@Controller('support-messages')
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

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
