import { config, type ReadSettings } from '../../src/pipeline/config.ts';
import type { Gray } from '../../src/pipeline/image.ts';
import { readValue } from '../../src/pipeline/read-cell.ts';
import { createNodeOcr } from './node-ocr.ts';
import { serve } from './pool.ts';

export interface TuneTask { settings: ReadSettings; values: Gray[] }

const engine = createNodeOcr();

serve<TuneTask, string[]>(async ({ settings, values }) => {
  const { ocr } = await engine;
  const out: string[] = [];
  for (const value of values) out.push((await readValue(value, settings, ocr, config)).text);
  return out;
});
