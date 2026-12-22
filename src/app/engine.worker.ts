/** Runs the pipeline off the main thread. Pictures are dropped after use. */
import { createWorker, OEM } from 'tesseract.js';
import { config } from '../pipeline/config.ts';
import { detectTable } from '../pipeline/detect.ts';
import { extractTable, type CellResult, type ExtractProgress } from '../pipeline/extract.ts';
import { apply, fromRgba, type Gray, type Point } from '../pipeline/image.ts';
import { tesseractOcr, type Ocr } from '../pipeline/ocr.ts';

export type EngineRequest =
  | { type: 'init'; assets: string }
  | { type: 'detect'; picture: ImageBitmap }
  | { type: 'extract'; picture: ImageBitmap };

export interface DetectReply {
  found: boolean;
  /** Names found, as [index in PARAMS, position in the picture in px]. */
  names: [number, Point][];
  /** Height of the print, px in the picture. */
  textHeight: number;
}

export interface ExtractReply { tableFound: boolean; cells: CellResult[] }

let ocr: Promise<Ocr> | undefined;

function toGray(picture: ImageBitmap): Gray {
  const { width, height } = picture;
  const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!;
  context.drawImage(picture, 0, 0);
  picture.close();
  return fromRgba(context.getImageData(0, 0, width, height).data, width, height);
}

async function handle(
  request: EngineRequest, onProgress: (progress: ExtractProgress) => void,
): Promise<DetectReply | ExtractReply | null> {
  if (request.type === 'init') {
    ocr = createWorker('eng', OEM.LSTM_ONLY, {
      workerPath: `${request.assets}worker.min.js`,
      corePath: request.assets.replace(/\/$/, ''),
      langPath: request.assets,
      workerBlobURL: false,
      // The service worker keeps the files, a second copy is not needed.
      cacheMethod: 'none',
    }).then(tesseractOcr);
    await ocr;
    return null;
  }
  const image = toGray(request.picture);
  const engine = await ocr!;
  if (request.type === 'extract') {
    const { tableFound, cells } = await extractTable(image, engine, config, onProgress);
    return { tableFound, cells };
  }
  const found = await detectTable(image, engine, config);
  return {
    found: found.found,
    names: found.names.map((n) => [n.index, apply(found.toImage, n)]),
    textHeight: found.textHeight * Math.hypot(found.toImage.a, found.toImage.d),
  };
}

addEventListener('message', (event: MessageEvent<{ id: number; request: EngineRequest }>) => {
  const { id, request } = event.data;
  handle(request, (progress) => postMessage({ id, progress })).then(
    (reply) => postMessage({ id, reply }),
    (error: unknown) => postMessage({ id, error: String(error) }),
  );
});
