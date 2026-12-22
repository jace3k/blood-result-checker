import sharp from 'sharp';
import { fromRgba, type Gray } from '../../src/pipeline/image.ts';

/** Decodes an image file, applying the rotation stored by the phone. */
export async function loadPhoto(file: string): Promise<Gray> {
  const { data, info } = await sharp(file).rotate().toColourspace('srgb').ensureAlpha()
    .raw().toBuffer({ resolveWithObject: true });
  return fromRgba(data, info.width, info.height);
}
