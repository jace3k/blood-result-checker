/**
 * Compares OCR settings on cells cut out of a test folder.
 *
 *   npm run tune -- [synthetic|photos|folder] [--only x] [--cells 150]
 *
 * It measures single readings; copy good settings to config.ts by hand and
 * confirm them with `npm run accuracy`.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { config } from '../src/pipeline/config.ts';
import type { Param } from '../src/pipeline/params.ts';
import type { ExtractResult } from './lib/extract-worker.ts';
import { runPool } from './lib/pool.ts';
import type { TuneTask } from './lib/tune-worker.ts';

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: { only: { type: 'string', default: '' }, cells: { type: 'string', default: '150' } },
});
const target = positionals[0] ?? 'synthetic';
const names: Record<string, string> = { synthetic: 'test-synthetic', photos: 'test-photos' };
const folder = names[target] ? path.join(import.meta.dirname, '..', names[target]) : path.resolve(target);

const expected: Record<string, Partial<Record<Param, string | null>>> =
  JSON.parse(await readFile(path.join(folder, 'expected.json'), 'utf8'));
const files = Object.keys(expected).filter((f) => f.includes(args.only));
const extracted = await runPool<string, ExtractResult>(
  './extract-worker.ts', files.map((f) => path.join(folder, f)));

const all = extracted.flatMap(({ extraction }, i) => extraction.cells
  .filter((c) => c.image && !c.issues.includes('empty') && expected[files[i]!]![c.param])
  .map((c) => ({ image: c.image!, want: expected[files[i]!]![c.param]! })));
// Every n-th cell, so all files and parameters stay represented.
const step = Math.max(1, all.length / Number(args.cells));
const cells = Array.from({ length: Math.min(all.length, Number(args.cells)) }, (_, i) => all[Math.floor(i * step)]!);
if (cells.length === 0) throw new Error('No readable cells found.');

const tasks: TuneTask[] = [];
for (const textHeight of [28, 32, 36]) {
  for (const blur of [0.03, 0.045, 0.06]) {
    for (const whitePoint of [0.75, 0.9, 1]) {
      const settings = { textHeight, blurSigma: Number((textHeight * blur).toFixed(1)), whitePoint };
      tasks.push({ settings, values: cells.map((c) => c.image) });
    }
  }
}
const readings = await runPool<TuneTask, string[]>('./tune-worker.ts', tasks);

console.log(`${cells.length} of ${all.length} cells from ${files.length} image(s)`);
console.log(`Now: ${JSON.stringify({ main: config.cell.main, check: config.cell.check})}\n`);
console.log('wrong  textHeight  blurSigma  whitePoint  mistakes');
tasks
  .map((t, i) => ({ t, wrong: cells.flatMap((c, j) => (readings[i]![j] === c.want ? [] : [`${c.want}>${readings[i]![j]}`])) }))
  .sort((a, b) => a.wrong.length - b.wrong.length)
  .forEach(({ t, wrong }) => console.log(
    `${String(wrong.length).padStart(5)}  ${String(t.settings.textHeight).padStart(10)}  ${String(t.settings.blurSigma).padStart(9)}`
    + `  ${String(t.settings.whitePoint).padStart(10)}  ${wrong.slice(0, 7).join(' ')}`));
