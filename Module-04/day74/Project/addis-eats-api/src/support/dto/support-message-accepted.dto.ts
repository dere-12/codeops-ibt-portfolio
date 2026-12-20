import { ApiProperty } from '@nestjs/swagger';

export class SupportMessageAcceptedDto {
  @ApiProperty({ example: '45b7b9a2-2cb7-4e88-bd1a-a44f90f3c9c8' })
  id!: string;

  @ApiProperty({ enum: ['PENDING'], example: 'PENDING' })
  status!: 'PENDING';

  @ApiProperty({ example: '2026-12-07T08:30:00.000Z' })
  createdAt!: string;
}
