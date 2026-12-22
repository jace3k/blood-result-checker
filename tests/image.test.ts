import { describe, expect, it } from 'vitest';
import { config } from '../src/pipeline/config.ts';
import { findOddGlyphs, makeGlyph, type GlyphSample } from '../src/pipeline/glyphs.ts';
import { createGray, estimateSkew, flattenBackground, gaussianBlur, removeStreaks, warp } from '../src/pipeline/image.ts';

describe('image helpers', () => {
  it('warp with the identity returns the same pixels', () => {
    const src = createGray(5, 4);
    src.data.forEach((_, i) => { src.data[i] = i * 10; });
    expect(warp(src, { a: 1, b: 0, c: 0, d: 0, e: 1, f: 0 }, 5, 4).data).toEqual(src.data);
  });
  it('blur keeps flat areas unchanged', () => {
    expect(gaussianBlur(createGray(20, 20, 120), 2).data.every((v) => Math.abs(v - 120) <= 1)).toBe(true);
  });
  it('flattenBackground removes a shadow but keeps text', () => {
    const src = createGray(200, 60);
    for (let y = 0; y < 60; y++) for (let x = 0; x < 200; x++) src.data[y * 200 + x] = 220 - x * 0.6;
    for (let y = 25; y < 35; y++) src.data[y * 200 + 150] = 40;
    const flat = flattenBackground(src, 12);
    expect(flat.data[10 * 200 + 190]).toBeGreaterThan(235);
    expect(flat.data[30 * 200 + 150]).toBeLessThan(120);
  });
  it('removeStreaks erases a crease', () => {
    const src = createGray(100, 40);
    src.data.fill(120, 20 * 100, 21 * 100);
    expect(Math.min(...removeStreaks(src, 0.7).data)).toBeGreaterThan(250);
  });
  it.each([-8, 0, 5])('measures a skew of %i degrees', (deg) => {
    const src = createGray(600, 600);
    const slope = Math.tan((deg * Math.PI) / 180);
    for (let line = 100; line < 500; line += 40) {
      for (let x = 60; x < 540; x++) {
        for (let t = 0; t < 8; t++) src.data[Math.round(line + (x - 300) * slope + t) * 600 + x] = 0;
      }
    }
    expect(Math.abs(estimateSkew(src, 20, 1, 0.2) - deg)).toBeLessThan(0.5);
  });
});

describe('findOddGlyphs', () => {
  const shape = (draw: (x: number, y: number) => boolean) => {
    const g = createGray(12, 18);
    g.data.forEach((_, i) => { if (draw(i % 12, Math.floor(i / 12))) g.data[i] = 0; });
    return makeGlyph(g, 0, 0, 11, 17);
  };
  const one = shape((x) => x > 4 && x < 8);
  const seven = shape((_, y) => y < 4);

  it('flags a digit that looks like another digit of the page', () => {
    const samples: GlyphSample[] = [
      { cell: 0, digit: '1', glyph: one }, { cell: 1, digit: '1', glyph: one },
      { cell: 2, digit: '7', glyph: seven }, { cell: 3, digit: '7', glyph: seven },
      { cell: 4, digit: '7', glyph: one },
    ];
    expect([...findOddGlyphs(samples, config.glyphs)]).toEqual([4]);
  });
});
