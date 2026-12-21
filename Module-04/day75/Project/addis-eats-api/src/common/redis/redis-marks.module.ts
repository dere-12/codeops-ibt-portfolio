import { Module } from '@nestjs/common';
import { RedisMarksService } from './redis-marks.service';

@Module({
  providers: [RedisMarksService],
  exports: [RedisMarksService],
})
export class RedisMarksModule {}
