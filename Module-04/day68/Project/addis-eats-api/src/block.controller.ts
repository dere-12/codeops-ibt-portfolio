import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { Worker } from 'node:worker_threads';
import { join } from 'node:path';
import { Public } from './common/decorators/public.decorator';

interface CsvSummary {
  rowCount: number;
  byteLength: number;
  firstRows: string[];
  elapsedMs: number;
}

@Controller('block')
export class BlockController {
  @Public()
  @Get('sync')
  runOnEventLoop(@Query('rows') rows?: string): CsvSummary {
    const rowCount = this.parseRowCount(rows);
    const startedAt = performance.now();
    const csv = this.buildCsv(rowCount);

    return {
      rowCount,
      byteLength: Buffer.byteLength(csv),
      firstRows: csv.split('\n').slice(0, 4),
      elapsedMs: Number((performance.now() - startedAt).toFixed(1)),
    };
  }

  @Public()
  @Get('worker')
  runInWorker(@Query('rows') rows?: string): Promise<CsvSummary> {
    const rowCount = this.parseRowCount(rows);

    return new Promise((resolve, reject) => {
      const worker = new Worker(join(__dirname, 'csv.worker.js'), {
        workerData: { rowCount },
      });
      let settled = false;

      worker.once('message', (result: CsvSummary) => {
        settled = true;
        resolve(result);
      });

      worker.once('error', (error) => {
        settled = true;
        reject(error);
      });

      worker.once('exit', (code) => {
        if (!settled && code !== 0) {
          reject(new Error(`CSV worker exited with code ${code}`));
        } else if (!settled) {
          reject(new Error('CSV worker exited without returning a result'));
        }
      });
    });
  }

  private parseRowCount(value?: string): number {
    const rowCount = value === undefined ? 200_000 : Number(value);

    if (!Number.isInteger(rowCount) || rowCount < 1_000 || rowCount > 500_000) {
      throw new BadRequestException(
        'rows must be an integer between 1000 and 500000',
      );
    }

    return rowCount;
  }

  private buildCsv(rowCount: number): string {
    const rows = ['id,customer,total'];

    for (let index = 1; index <= rowCount; index += 1) {
      rows.push(`${index},Customer ${index},${index * 100}`);
    }

    return rows.join('\n');
  }
}
