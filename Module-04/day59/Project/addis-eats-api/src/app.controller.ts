import { Controller, Get, ParseIntPipe, Query } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  // Exercise-only(for day59 only) endpoint for demonstrating the five-second timeout.
  @Get('slow')
  slow(@Query('ms', ParseIntPipe) milliseconds: number) {
    return this.appService.delay(milliseconds);
  }
}
