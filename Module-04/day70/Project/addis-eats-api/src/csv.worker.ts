import { parentPort, workerData } from 'node:worker_threads';

interface CsvWorkerData {
  rowCount: number;
}

const { rowCount } = workerData as CsvWorkerData;
const startedAt = performance.now();
const rows = ['id,customer,total'];

for (let index = 1; index <= rowCount; index += 1) {
  rows.push(`${index},Customer ${index},${index * 100}`);
}

const csv = rows.join('\n');

parentPort?.postMessage({
  rowCount,
  byteLength: Buffer.byteLength(csv),
  firstRows: rows.slice(0, 4),
  elapsedMs: Number((performance.now() - startedAt).toFixed(1)),
});
