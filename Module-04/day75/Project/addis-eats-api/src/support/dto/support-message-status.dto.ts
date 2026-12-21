import { ApiProperty } from '@nestjs/swagger';
import type {
  SupportCategory,
  SupportMessageStatus,
  Urgency,
} from '../support.types';

export class SupportMessageStatusDto {
  @ApiProperty({ example: '45b7b9a2-2cb7-4e88-bd1a-a44f90f3c9c8' })
  id!: string;

  @ApiProperty({ enum: ['PENDING', 'CLASSIFIED'], example: 'PENDING' })
  status!: SupportMessageStatus;

  @ApiProperty({
    enum: ['DELIVERY_FAILURE', 'FOOD_QUALITY', 'PAYMENT', 'ACCOUNT', 'OTHER'],
    nullable: true,
    example: null,
  })
  category!: SupportCategory | null;

  @ApiProperty({ enum: ['LOW', 'HIGH'], nullable: true, example: null })
  urgency!: Urgency | null;

  @ApiProperty({ example: '2026-12-12T10:00:00.000Z' })
  createdAt!: string;
}
