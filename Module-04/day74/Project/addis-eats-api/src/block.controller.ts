import { BadRequestException, Controller, Get, Query } from '@nestjs/common';
import { Worker } from 'node:worker_threads';
import { join } from 'node:path';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProperty,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from './common/decorators/public.decorator';

class CsvSummaryDto {
  @ApiProperty({
    example: 200000,
    description: 'Number of CSV rows generated.',
  })
  rowCount!: number;

  @ApiProperty({
    example: 6230000,
    description: 'Generated CSV size in bytes.',
  })
  byteLength!: number;

  @ApiProperty({
    type: [String],
    example: [
      'id,customer,total',
      '1,Customer 1,100',
      '2,Customer 2,200',
      '3,Customer 3,300',
    ],
    description: 'The header and first three generated rows.',
  })
  firstRows!: string[];

  @ApiProperty({
    example: 125.4,
    description: 'Generation time in milliseconds.',
  })
  elapsedMs!: number;
}

@ApiTags('system')
@Controller('block')
export class BlockController {
  @Public()
  @Get('sync')
  @ApiOperation({
    summary: 'Generate CSV data on the main event loop for comparison',
  })
  @ApiQuery({
    name: 'rows',
    required: false,
    type: Number,
    example: 200000,
    description: 'Number of rows to generate (1000–500000; default 200000).',
  })
  @ApiOkResponse({
    type: CsvSummaryDto,
    description: 'CSV generation summary from the main event loop.',
  })
  @ApiBadRequestResponse({
    description: 'rows must be an integer between 1000 and 500000',
  })
  runOnEventLoop(@Query('rows') rows?: string): CsvSummaryDto {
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
  @ApiOperation({
    summary: 'Generate CSV data in a worker thread for comparison',
  })
  @ApiQuery({
    name: 'rows',
    required: false,
    type: Number,
    example: 200000,
    description: 'Number of rows to generate (1000–500000; default 200000).',
  })
  @ApiOkResponse({
    type: CsvSummaryDto,
    description: 'CSV generation summary from a worker thread.',
  })
  @ApiBadRequestResponse({
    description: 'rows must be an integer between 1000 and 500000',
  })
  runInWorker(@Query('rows') rows?: string): Promise<CsvSummaryDto> {
    const rowCount = this.parseRowCount(rows);

    return new Promise((resolve, reject) => {
      const worker = new Worker(join(__dirname, 'csv.worker.js'), {
        workerData: { rowCount },
      });
      let settled = false;

      worker.once('message', (result: CsvSummaryDto) => {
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
