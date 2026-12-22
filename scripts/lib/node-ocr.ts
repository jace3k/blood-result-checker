import path from 'node:path';
import { createWorker, OEM } from 'tesseract.js';
import { tesseractOcr, type Ocr } from '../../src/pipeline/ocr.ts';

const LANG_PATH = path.resolve(
  import.meta.dirname, '../../node_modules/@tesseract.js-data/eng/4.0.0_best_int',
);

/** Tesseract in Node, using the locally installed language file. */
export async function createNodeOcr(): Promise<{ ocr: Ocr; close: () => Promise<void> }> {
  const worker = await createWorker('eng', OEM.LSTM_ONLY, {
    langPath: LANG_PATH,
    gzip: true,
    cacheMethod: 'none',
  });
  return { ocr: tesseractOcr(worker), close: async () => { await worker.terminate(); } };
}
