import { config } from '../../src/pipeline/config.ts';
import { extractTable, type Extraction } from '../../src/pipeline/extract.ts';
import { loadPhoto } from './load-photo.ts';
import { createNodeOcr } from './node-ocr.ts';
import { serve } from './pool.ts';

export interface ExtractResult { extraction: Extraction; ms: number }

const engine = createNodeOcr();

serve<string, ExtractResult>(async (file) => {
  const image = await loadPhoto(file);
  const { ocr } = await engine;
  const started = performance.now();
  return { extraction: await extractTable(image, ocr, config), ms: performance.now() - started };
});
