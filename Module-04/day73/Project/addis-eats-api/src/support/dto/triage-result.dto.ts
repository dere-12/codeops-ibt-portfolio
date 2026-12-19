import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import {
  SUPPORT_CATEGORIES,
  URGENCY_LEVELS,
  type SupportCategory,
  type Urgency,
} from '../support.types';

export class TriageResultDto {
  @ApiProperty({ enum: [...SUPPORT_CATEGORIES] })
  @IsIn([...SUPPORT_CATEGORIES])
  category!: SupportCategory;

  @ApiProperty({ enum: [...URGENCY_LEVELS] })
  @IsIn([...URGENCY_LEVELS])
  urgency!: Urgency;
}
