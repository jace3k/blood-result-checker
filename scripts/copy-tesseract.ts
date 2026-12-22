/** Copies the Tesseract files the app serves itself to public/tesseract/. */
import { copyFile, mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = path.join(import.meta.dirname, '..');
const target = path.join(root, 'public/tesseract');
const files = [
  'tesseract.js/dist/worker.min.js',
  // The browser picks one of these, depending on its WebAssembly support.
  'tesseract.js-core/tesseract-core-lstm.wasm.js',
  'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js',
  '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
];
await mkdir(target, { recursive: true });
for (const file of files) {
  await copyFile(path.join(root, 'node_modules', file), path.join(target, path.basename(file)));
}
