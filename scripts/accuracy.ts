/**
 * Measures the pipeline against known values.
 *
 *   npm run accuracy                    both folders, reported separately
 *   npm run accuracy -- synthetic       test-synthetic/ only
 *   npm run accuracy -- photos          test-photos/ only
 *   npm run accuracy -- path/to/folder  any folder with an expected.json
 *
 *   --only x   only files whose name contains x, for quick checks
 *   --verbose  also list cells that were flagged although read correctly
 *   --debug    save crops of all listed cells to .debug/ (git-ignored)
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import type { CellResult } from '../src/pipeline/extract.ts';
import { PARAMS, type Param } from '../src/pipeline/params.ts';
import { parseRange } from '../src/pipeline/range.ts';
import type { ExtractResult } from './lib/extract-worker.ts';
import { runPool } from './lib/pool.ts';

const ROOT = path.join(import.meta.dirname, '..');
const FOLDERS: Record<string, string> = {
  synthetic: path.join(ROOT, 'test-synthetic'),
  photos: path.join(ROOT, 'test-photos'),
};

const { values: args, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    only: { type: 'string', default: '' },
    verbose: { type: 'boolean', default: false },
    debug: { type: 'boolean', default: false },
  },
});

type Printed = Partial<Record<Param, string | null>>;
/** `ranges` is optional and written as "4,0-10,0". */
type Expected = Record<string, Printed & { ranges?: Printed }>;

type Outcome =
  | 'correct'
  /** Right value, but the user is asked to check it. */
  | 'correct-flagged'
  /** Wrong value, flagged for the user. */
  | 'wrong-flagged'
  /** No value given, flagged for the user. */
  | 'unread'
  /** Wrong value and no warning: the outcome that must not happen. */
  | 'WRONG-SILENT';

interface Row { file: string; param: Param; outcome: Outcome; expected: string | null; cell: CellResult }

function judge(cell: CellResult, expected: string | null): Outcome {
  if (cell.value === null) return expected === null ? 'correct' : 'unread';
  const flagged = cell.issues.length > 0;
  if (cell.value === expected) return flagged ? 'correct-flagged' : 'correct';
  return flagged ? 'wrong-flagged' : 'WRONG-SILENT';
}

/** Checks expected.json by hand-written-file standards: typos are likely. */
function checkExpected(expected: Expected, folder: string): void {
  for (const [file, { ranges, ...values }] of Object.entries(expected)) {
    if (!existsSync(path.join(folder, file))) throw new Error(`expected.json lists ${file}, which does not exist.`);
    for (const [param, value] of Object.entries(ranges ?? {})) {
      if (!PARAMS.includes(param as Param) || (value !== null && !parseRange(value))) {
        throw new Error(`${file}: range of ${param} must look like "4,0-10,0" or "0", or be null.`);
      }
    }
    for (const [param, value] of Object.entries(values)) {
      if (!PARAMS.includes(param as Param)) throw new Error(`${file}: unknown parameter "${param}".`);
      if (value !== null && !/^\d+(,\d+)?$/.test(value)) {
        throw new Error(`${file}: ${param} must be text with a decimal comma, such as "4,85", or null.`);
      }
    }
  }
}

async function evaluate(folder: string): Promise<void> {
  const label = path.relative(ROOT, folder) || folder;
  const real = folder === FOLDERS.photos;
  console.log(`\n=== ${label} ===`);
  const images = existsSync(folder)
    ? (await readdir(folder)).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort() : [];
  if (images.length === 0) {
    console.log('No images yet, skipped.');
    return;
  }
  const expectedPath = path.join(folder, 'expected.json');
  if (!existsSync(expectedPath)) {
    console.log(`${images.length} image(s), but no expected.json. See test-photos/README.md.`);
    process.exitCode = 1;
    return;
  }
  const expected: Expected = JSON.parse(await readFile(expectedPath, 'utf8'));
  checkExpected(expected, folder);
  const files = images.filter((f) => expected[f] && f.includes(args.only));
  const unlisted = images.filter((f) => !expected[f]);
  if (unlisted.length > 0) console.log(`Not in expected.json, skipped: ${unlisted.join(', ')}`);
  if (files.length === 0) return;

  const extracted = await runPool<string, ExtractResult>(
    './extract-worker.ts', files.map((f) => path.join(folder, f)));
  const results = new Map(files.map((f, i) => [f, extracted[i]!]));

  const rows: Row[] = files.flatMap((file) => results.get(file)!.extraction.cells
    .filter((cell) => expected[file]![cell.param] !== undefined)
    .map((cell) => {
      const want = expected[file]![cell.param]!;
      return { file, param: cell.param, outcome: judge(cell, want), expected: want, cell };
    }));

  const listed = rows.filter((r) => r.outcome !== 'correct' && (args.verbose || r.outcome !== 'correct-flagged'));
  printSummary(rows, files, results, real);
  printErrors(listed);
  printRanges(files, results, expected);
  if (args.debug) await saveCrops(listed, path.join(ROOT, '.debug', path.basename(folder)));
  if (!real) {
    console.log('\nNote: synthetic images do not prove real-world accuracy. They only show that');
    console.log('the pipeline works on the distortions the generator knows about.');
  }
}

const OUTCOMES: Outcome[] = ['correct', 'correct-flagged', 'wrong-flagged', 'unread', 'WRONG-SILENT'];

function printSummary(
  rows: Row[], files: string[], results: Map<string, ExtractResult>, real: boolean,
): void {
  const count = (group: Row[], outcome: Outcome) => group.filter((r) => r.outcome === outcome).length;
  const percent = (n: number) => `${((100 * n) / rows.length).toFixed(1)}%`;
  const found = files.filter((f) => results.get(f)!.extraction.tableFound).length;
  console.log(`Images: ${files.length}, table found: ${found}. Cells: ${rows.length}.`);
  const right = count(rows, 'correct') + count(rows, 'correct-flagged');
  console.log(`Read correctly: ${right} (${percent(right)})`);
  for (const o of OUTCOMES) console.log(`  ${o.padEnd(16)} ${String(count(rows, o)).padStart(4)}  ${percent(count(rows, o))}`);
  const times = files.map((f) => results.get(f)!.ms).sort((a, b) => a - b);
  console.log(`Median time per image on this computer: ${(times[times.length >> 1]! / 1000).toFixed(1)} s`);

  // Synthetic files are grouped by distortion, real ones listed one by one.
  const groupOf = (file: string) => (real ? file : file.replace(/^r\d+-|\.\w+$/g, ''));
  const groups = [...new Set(files.map(groupOf))];
  const width = Math.max(12, ...groups.map((g) => g.length + 1));
  console.log(`\n${''.padEnd(width)}${OUTCOMES.map((o) => o.padStart(17)).join('')}`);
  for (const g of groups) {
    const group = rows.filter((r) => groupOf(r.file) === g);
    console.log(g.padEnd(width) + OUTCOMES.map((o) => String(count(group, o)).padStart(17)).join(''));
  }
}

function printRanges(files: string[], results: Map<string, ExtractResult>, expected: Expected): void {
  const lines: string[] = [];
  const count = { right: 0, flagged: 0, silent: 0, unneeded: 0 };
  for (const file of files) {
    for (const { param, range } of results.get(file)!.extraction.cells) {
      const want = expected[file]!.ranges?.[param];
      if (!want) continue;
      const right = parseRange(want)!.join() === `${range.low},${range.high}`;
      if (right) count.right++;
      if (right && range.doubtful) count.unneeded++;
      if (right) continue;
      count[range.doubtful ? 'flagged' : 'silent']++;
      lines.push(`  ${range.doubtful ? 'flagged' : 'SILENT'}  ${file} ${param}: expected ${want}, got ${range.low ?? '?'}-${range.high ?? '?'}`);
    }
  }
  const total = count.right + count.flagged + count.silent;
  if (total === 0) return;
  console.log(`\nReference ranges: ${count.right} of ${total} correct (${((100 * count.right) / total).toFixed(1)}%),`
    + ` ${count.unneeded} of them flagged; wrong and flagged: ${count.flagged}; WRONG-SILENT: ${count.silent}`);
  for (const line of lines) console.log(line);
}

function printErrors(rows: Row[]): void {
  if (rows.length === 0) {
    console.log('\nNo errors to list.');
    return;
  }
  console.log(`\n${rows.length} cell(s) to look at:`);
  for (const r of rows) {
    const got = r.cell.value ?? (r.cell.rawText ? `unreadable ("${r.cell.rawText}")` : 'nothing');
    console.log(`  ${r.outcome.padEnd(16)} ${r.file} ${r.param}: expected ${r.expected ?? 'nothing'}, got ${got}`
      + ` [${r.cell.issues.join(', ')}] confidence ${Math.round(r.cell.confidence)}`);
  }
}

async function saveCrops(rows: Row[], dir: string): Promise<void> {
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  for (const r of rows) {
    const image = r.cell.image;
    if (!image) continue;
    const name = `${path.parse(r.file).name}_${r.param.replace('%', 'pct').replace('#', 'num')}.png`;
    await sharp(image.data, { raw: { width: image.width, height: image.height, channels: 1 } })
      .png().toFile(path.join(dir, name));
  }
  console.log(`Cell crops saved to ${path.relative(ROOT, dir)}/`);
}

const targets = positionals.length > 0 ? positionals : ['synthetic', 'photos'];
for (const t of targets) await evaluate(FOLDERS[t] ?? path.resolve(t));
