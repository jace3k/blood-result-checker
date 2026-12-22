/** Draws the app icons. The results are committed; rerun after a change. */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const out = path.join(import.meta.dirname, '../public/icons');
const rows = [176, 232, 288, 344];

/** A printed table inside viewfinder corners. */
const draw = (radius: number, scale: number) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<rect width="512" height="512" rx="${radius}" fill="#0b5d4e"/>
<g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
<path d="M96 176V96h80M336 96h80v80M416 336v80h-80M176 416H96v-80" fill="none" stroke="#46e0b8" stroke-width="28" stroke-linecap="round" stroke-linejoin="round"/>
<path d="${rows.map((y) => `M160 ${y - 4}h72M288 ${y - 4}h64`).join('')}" fill="none" stroke="#fff" stroke-width="24" stroke-linecap="round"/>
</g></svg>`;

await mkdir(out, { recursive: true });
await writeFile(path.join(out, 'icon.svg'), `${draw(96, 1)}\n`);
const png = (svg: string, size: number, name: string) =>
  sharp(Buffer.from(svg)).resize(size).png().toFile(path.join(out, name));
await png(draw(96, 1), 192, 'icon-192.png');
await png(draw(96, 1), 512, 'icon-512.png');
// iOS and Android cut these to their own shape, so the background is full.
await png(draw(0, 0.8), 512, 'icon-maskable-512.png');
await png(draw(0, 0.88), 180, 'icon-180.png');
