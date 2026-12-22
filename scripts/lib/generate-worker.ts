import path from 'node:path';
import sharp from 'sharp';
import { fromRgba } from '../../src/pipeline/image.ts';
import { takePhoto, VARIANTS } from './photo.ts';
import { serve } from './pool.ts';
import { createRng, makeValues, RANGES, renderSvg, type Values } from './report.ts';

export interface GenerateTask { seed: number; report: number; variant: number; out: string }
export interface GenerateResult { name: string; values: Values & { ranges: Values } }

serve<GenerateTask, GenerateResult>(async ({ seed, report, variant, out }) => {
  // The page depends on the report only, the photo on report and variant.
  const rng = createRng(seed * 1000 + report);
  const values = makeValues(rng);
  const { data, info } = await sharp(Buffer.from(renderSvg(values, report, rng)))
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const page = fromRgba(data, info.width, info.height);
  const photoRng = createRng((seed * 1000 + report) * 100 + variant);
  const name = `r${String(report).padStart(2, '0')}-${VARIANTS[variant]}.jpg`;
  const { image, quality } = takePhoto(page, VARIANTS[variant]!, photoRng);
  await sharp(image.data, { raw: { width: image.width, height: image.height, channels: 1 } })
    .jpeg({ quality }).toFile(path.join(out, name));
  return { name, values: { ...values, ranges: RANGES } };
});
