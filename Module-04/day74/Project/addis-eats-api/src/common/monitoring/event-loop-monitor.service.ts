import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { PinoLogger } from 'nestjs-pino';

@Injectable()
export class EventLoopMonitorService implements OnModuleInit, OnModuleDestroy {
  private readonly histogram = monitorEventLoopDelay({ resolution: 20 });
  private timer?: NodeJS.Timeout;

  constructor(private readonly logger: PinoLogger) {
    this.logger.setContext(EventLoopMonitorService.name);
  }

  onModuleInit(): void {
    this.histogram.enable();

    this.timer = setInterval(() => {
      const meanMs = this.histogram.mean / 1e6;
      const p99Ms = this.histogram.percentile(99) / 1e6;

      this.logger.debug(
        {
          loopMeanMs: Number.isFinite(meanMs)
            ? Number(meanMs.toFixed(1))
            : null,
          loopP99Ms: Number.isFinite(p99Ms) ? Number(p99Ms.toFixed(1)) : null,
        },
        'Event-loop delay measurement',
      );

      this.histogram.reset();
    }, 10_000);

    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }

    this.histogram.disable();
  }
}
