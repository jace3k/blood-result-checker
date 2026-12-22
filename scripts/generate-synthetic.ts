/**
 * Writes made-up reports to test-synthetic/.
 *
 *   npm run generate -- [--seed 1] [--reports 3] [--out test-synthetic]
 */
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import type { GenerateResult, GenerateTask } from './lib/generate-worker.ts';
import { VARIANTS } from './lib/photo.ts';
import { runPool } from './lib/pool.ts';

const { values: args } = parseArgs({
  options: {
    seed: { type: 'string', default: '1' },
    reports: { type: 'string', default: '3' },
    out: { type: 'string', default: path.join(import.meta.dirname, '../test-synthetic') },
  },
});
if (path.basename(path.resolve(args.out)) === 'test-photos') {
  throw new Error('test-photos/ is for real photos only.');
}

await mkdir(args.out, { recursive: true });
for (const file of await readdir(args.out)) {
  if (/^r\d+-[a-z]+\.jpg$/.test(file)) await rm(path.join(args.out, file));
}

const tasks: GenerateTask[] = [];
for (let report = 1; report <= Number(args.reports); report++) {
  VARIANTS.forEach((_, variant) => tasks.push({ seed: Number(args.seed), report, variant, out: args.out }));
}
const results = await runPool<GenerateTask, GenerateResult>('./generate-worker.ts', tasks);
const expected = Object.fromEntries(results.map((r) => [r.name, r.values]));
await writeFile(path.join(args.out, 'expected.json'), `${JSON.stringify(expected, null, 2)}\n`);
console.log(`Wrote ${Object.keys(expected).length} images to ${args.out}`);
