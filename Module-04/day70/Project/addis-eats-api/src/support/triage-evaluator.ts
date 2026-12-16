import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FakeAiService } from '../common/ai/fake-ai.service';
import { TriageResultDto } from './dto/triage-result.dto';
import type { TriageResult } from './support.types';

interface TriageCase {
  text: string;import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FakeAiService } from '../common/ai/fake-ai.service';
import { TriageResultDto } from './dto/triage-result.dto';
import type { TriageResult } from './support.types';

function writeLine(message: string): void {
  process.stdout.write(`${message}\n`);
}

interface TriageCase {
  text: string;
  expect: TriageResult;
}

async function runEvaluation(): Promise<void> {
  const cases = JSON.parse(
    readFileSync(resolve(process.cwd(), 'prompts/triage.cases.json'), 'utf8'),
  ) as TriageCase[];

  const ai = new FakeAiService();
  let correct = 0;

  for (const [index, testCase] of cases.entries()) {
    const completion = await ai.complete({
      system: 'Classify the support message.',
      user: testCase.text,
      maxTokens: 40,
      temperature: 0,
    });

    let parsed: unknown;

    try {
      parsed = JSON.parse(completion.text);
    } catch {
      writeLine(`Case ${index + 1}: INCORRECT (invalid JSON)`);
      continue;
    }

    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      writeLine(`Case ${index + 1}: INCORRECT (invalid response shape)`);
      continue;
    }

    const result = plainToInstance(TriageResultDto, parsed);
    const errors = await validate(result, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    const passed =
      errors.length === 0 &&
      result.category === testCase.expect.category &&
      result.urgency === testCase.expect.urgency;

    if (passed) {
      correct += 1;
    }

    writeLine(
      `Case ${index + 1}: ${passed ? 'CORRECT' : 'INCORRECT'} ` +
        `(expected ${testCase.expect.category}/${testCase.expect.urgency}, ` +
        `received ${String(result.category)}/${String(result.urgency)})`,
    );
  }

  const score = cases.length === 0 ? 0 : (correct / cases.length) * 100;

  writeLine(
    `\nTriage evaluation: ${correct}/${cases.length} (${score.toFixed(0)}%)`,
  );
  writeLine('Target: above 80%');

  if (score <= 80) {
    process.exitCode = 1;
  }
}

void runEvaluation().catch((error: unknown) => {
  console.error('Triage evaluation failed:', error);
  process.exitCode = 1;
});
  expect: TriageResult;
}

async function runEvaluation(): Promise<void> {
  const cases = JSON.parse(
    readFileSync(resolve(process.cwd(), 'prompts/triage.cases.json'), 'utf8'),
  ) as TriageCase[];

  const ai = new FakeAiService();
  let correct = 0;

  for (const [index, testCase] of cases.entries()) {
    const completion = await ai.complete({
      system: 'Classify the support message.',
      user: testCase.text,
      maxTokens: 40,
      temperature: 0,
    });

    let parsed: unknown;

    try {
      parsed = JSON.parse(completion.text);
    } catch {
      console.log(`Case ${index + 1}: INCORRECT (invalid JSON)`);
      continue;
    }

    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      console.log(`Case ${index + 1}: INCORRECT (invalid response shape)`);
      continue;
    }

    const result = plainToInstance(TriageResultDto, parsed);
    const errors = await validate(result, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    const passed =
      errors.length === 0 &&
      result.category === testCase.expect.category &&
      result.urgency === testCase.expect.urgency;

    if (passed) {
      correct += 1;
    }

    console.log(
      `Case ${index + 1}: ${passed ? 'CORRECT' : 'INCORRECT'} ` +
        `(expected ${testCase.expect.category}/${testCase.expect.urgency}, ` +
        `received ${String(result.category)}/${String(result.urgency)})`,
    );
  }

  const score = cases.length === 0 ? 0 : (correct / cases.length) * 100;

  console.log(
    `\nTriage evaluation: ${correct}/${cases.length} (${score.toFixed(0)}%)`,
  );
  console.log('Target: above 80%');

  if (score <= 80) {
    process.exitCode = 1;
  }
}

void runEvaluation().catch((error: unknown) => {
  console.error('Triage evaluation failed:', error);
  process.exitCode = 1;
});
