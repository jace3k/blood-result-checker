import type { PipelineConfig } from './config.ts';
import { warp, type Gray } from './image.ts';

/**
 * A check that does not depend on OCR: one report uses one font, so equal
 * digits look alike. A digit that resembles another digit's shape more than
 * its own was probably misread, for example a blurred dotted zero as "8".
 */

/** A digit scaled to a fixed size, with zero mean and unit length. */
export type Glyph = Float32Array;

const WIDTH = 12;
const HEIGHT = 18;

export function makeGlyph(src: Gray, x0: number, y0: number, x1: number, y1: number): Glyph {
  const sx = (x1 - x0 + 1) / WIDTH;
  const sy = (y1 - y0 + 1) / HEIGHT;
  const small = warp(src, { a: sx, b: 0, c: x0 + sx / 2 - 0.5, d: 0, e: sy, f: y0 + sy / 2 - 0.5 }, WIDTH, HEIGHT);
  return unit(Float32Array.from(small.data));
}

function unit(v: Float32Array): Glyph {
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const centered = v.map((x) => x - mean);
  const length = Math.hypot(...centered) || 1;
  return centered.map((x) => x / length);
}

const correlate = (a: Glyph, b: Glyph): number => a.reduce((sum, x, i) => sum + x * b[i]!, 0);

export interface GlyphSample { cell: number; digit: string; glyph: Glyph }

/** Cells with at least one digit that looks like a different digit. */
export function findOddGlyphs(samples: GlyphSample[], cfg: PipelineConfig['glyphs']): Set<number> {
  const odd = new Set<number>();
  for (const s of samples) {
    // Leave the cell itself out, or a misread digit would vouch for itself.
    const others = samples.filter((o) => o.cell !== s.cell);
    let own = cfg.unknownDigit;
    let best = -1;
    for (const digit of new Set(others.map((o) => o.digit))) {
      const same = others.filter((o) => o.digit === digit);
      const sum = new Float32Array(WIDTH * HEIGHT);
      for (const o of same) o.glyph.forEach((x, i) => { sum[i]! += x; });
      const score = correlate(s.glyph, unit(sum));
      if (digit === s.digit) own = score;
      else if (same.length >= 2) best = Math.max(best, score);
    }
    if (best > own + cfg.margin) odd.add(s.cell);
  }
  return odd;
}
