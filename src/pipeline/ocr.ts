import type { Worker } from 'tesseract.js';
import { encodePgm, type Gray } from './image.ts';

export interface Word {
  text: string;
  confidence: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface OcrOptions { psm: string; whitelist?: string }

export interface Ocr {
  recognize(image: Gray, options: OcrOptions): Promise<Word[]>;
}

/**
 * Wraps a Tesseract.js worker. The caller creates the worker, because file
 * locations differ between Node and the browser.
 */
export function tesseractOcr(worker: Worker): Ocr {
  // Parameters are worker-wide, so calls must not interleave.
  let queue: Promise<unknown> = Promise.resolve();
  const run = async (image: Gray, { psm, whitelist = '' }: OcrOptions): Promise<Word[]> => {
    await worker.setParameters({
      tessedit_pageseg_mode: psm as never,
      tessedit_char_whitelist: whitelist,
      user_defined_dpi: '300',
      debug_file: '/dev/null',
    });
    // Tesseract.js passes any byte array through; its types name only Buffer.
    const { data } = await worker.recognize(encodePgm(image) as never, {}, { blocks: true, text: false });
    return (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) =>
      l.words.map((w) => ({ text: w.text, confidence: w.confidence, ...w.bbox })))));
  };
  return {
    recognize(image, options) {
      const result = queue.then(() => run(image, options));
      queue = result.catch(() => undefined);
      return result;
    },
  };
}
