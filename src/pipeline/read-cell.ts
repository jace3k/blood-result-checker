import type { PipelineConfig, ReadSettings } from './config.ts';
import { median } from './detect.ts';
import { makeGlyph, type Glyph } from './glyphs.ts';
import {
  crop, flattenBackground, gaussianBlur, otsu, removeStreaks, stretchContrast, warp, createGray, type Gray,
} from './image.ts';
import type { CellLocation } from './locate.ts';
import type { Ocr } from './ocr.ts';
import { isTypicalRange, parseRange } from './range.ts';
import { isValidFormat } from './validate.ts';

export type ReadIssue =
  /** No text in the cell. */
  | 'empty'
  /** The text is not a number in the printed format. */
  | 'bad-format'
  /** Two readings with different settings gave different results. */
  | 'readings-differ'
  | 'low-confidence'
  /** A comma, digit or other mark visible in the image is missing from the text. */
  | 'character-missing'
  /** Ink touches the edge of the cell, so part of the value may be outside. */
  | 'cut-off';

export interface CellReading {
  /** Null when the cell could not be read as a number. */
  value: string | null;
  /** What OCR returned, for display and debugging only. */
  rawText: string;
  confidence: number;
  issues: ReadIssue[];
  /** Shapes of the digits, if they match the digits of `value` one to one. */
  glyphs: Glyph[];
  /** The straightened cell, for the confirmation screen. */
  image: Gray;
}

export async function readCell(
  image: Gray, cell: CellLocation, ocr: Ocr, cfg: PipelineConfig,
): Promise<CellReading> {
  const { strip, ink } = isolate(image, cell, cfg);
  if (!ink) return { value: null, rawText: '', confidence: 0, issues: ['empty'], glyphs: [], image: strip };
  return readNumber(cutNumber(strip, ink.blobs, ink.line, cfg), ocr, cfg);
}

async function readNumber(ink: IsolatedNumber, ocr: Ocr, cfg: PipelineConfig): Promise<CellReading> {
  const c = cfg.cell;
  const first = await readValue(ink.image, c.main, ocr, cfg);
  const second = await readValue(ink.image, c.check, ocr, cfg);
  // If only the second reading is a number, show that one; it gets flagged.
  const main = !isValidFormat(first.text) && isValidFormat(second.text) ? second : first;

  const issues: ReadIssue[] = [];
  const valid = isValidFormat(main.text);
  if (!valid) issues.push('bad-format');
  if (first.text !== second.text) issues.push('readings-differ');
  if (main.confidence < c.minConfidence) issues.push('low-confidence');
  const digits = main.text.replace(/\D/g, '').length;
  if (ink.marks > digits || (ink.commas > 0 && !main.text.includes(','))) issues.push('character-missing');
  if (ink.cutOff) issues.push('cut-off');
  return {
    value: valid ? main.text : null,
    rawText: main.text,
    confidence: main.confidence,
    issues,
    glyphs: valid && ink.glyphs.length === digits ? ink.glyphs : [],
    image: ink.image,
  };
}

/** Cuts the cell out and finds the text in it. */
function isolate(image: Gray, cell: CellLocation, cfg: PipelineConfig) {
  const c = cfg.cell;
  let strip = extractStrip(image, cell, c.textHeight, cfg);
  let ink = findInk(strip, cfg);
  if (ink && Math.abs(ink.shift) > 0.15 * c.textHeight) {
    // The line was estimated slightly too high or low: cut it out again.
    const by = (ink.shift / c.textHeight) * cell.textHeight;
    const origin = { x: cell.origin.x - cell.along.y * by, y: cell.origin.y + cell.along.x * by };
    strip = extractStrip(image, { ...cell, origin }, c.textHeight, cfg);
    ink = findInk(strip, cfg);
  }
  return { strip, ink };
}

export interface RangeReading {
  /** Limits as printed, or null when the range could not be read. */
  low: string | null;
  high: string | null;
  /** The user should compare the range with the printout. */
  doubtful: boolean;
  /** Digit shapes of each limit, for the check across the page. */
  glyphs: { text: string; glyphs: Glyph[] }[];
  image: Gray | null;
}

/**
 * Reads one entry of the "Wartości referencyjne" column, such as "4,0-10,0".
 * The limits are cut apart at the dash and read like any other number.
 */
export async function readRange(
  image: Gray, cell: CellLocation, ocr: Ocr, cfg: PipelineConfig,
): Promise<RangeReading> {
  const th = cfg.cell.textHeight;
  const { strip, ink } = isolate(image, cell, { ...cfg, cell: { ...cfg.cell, wordGap: cfg.range.wordGap } });
  if (!ink) return { low: null, high: null, doubtful: true, glyphs: [], image: null };
  const { blobs, line } = ink;
  const whole = cutNumber(strip, blobs, line, cfg);
  const dashes = blobs.map((b, i) => ({ b, i })).filter(({ b, i }) => i > 0 && i < blobs.length - 1
    && b.y1 - b.y0 < 0.3 * th && b.x1 - b.x0 > 0.2 * th && Math.abs((b.y0 + b.y1) / 2 - line) < 0.25 * th);

  const parts = dashes.length === 1
    ? [blobs.slice(0, dashes[0]!.i), blobs.slice(dashes[0]!.i + 1)] : [blobs];

  // Tesseract is unreliable on a lone digit, so "7-12,0" is read as a whole.
  if (parts.length === 2 && parts.some((part) => cutNumber(strip, part, line, cfg).marks === 1)) {
    const allowed = `${cfg.cell.whitelist}-`;
    const first = await readValue(whole.image, cfg.cell.main, ocr, cfg, allowed);
    const second = await readValue(whole.image, cfg.cell.check, ocr, cfg, allowed);
    const range = parseRange(first.text);
    return {
      low: range?.[0] ?? null,
      high: range?.[1] ?? null,
      doubtful: !range || first.text !== second.text || first.confidence < cfg.cell.minConfidence
        || whole.marks !== first.text.replace(/\D/g, '').length || whole.cutOff
        || !isTypicalRange(cell.param, range, cfg.range.maxTypicalRatio),
      glyphs: [],
      image: whole.image,
    };
  }

  const readings: CellReading[] = [];
  for (const part of parts) readings.push(await readNumber(cutNumber(strip, part, line, cfg), ocr, cfg));
  const range = readings.every((r) => r.value !== null) ? parseRange(readings.map((r) => r.value).join('-')) : null;
  return {
    low: range?.[0] ?? null,
    high: range?.[1] ?? null,
    doubtful: !range || readings.some((r) => r.issues.length > 0)
      || !isTypicalRange(cell.param, range, cfg.range.maxTypicalRatio),
    glyphs: range ? readings.map((r) => ({ text: r.value!, glyphs: r.glyphs })) : [],
    image: whole.image,
  };
}

/** One OCR reading of an isolated value. */
export async function readValue(
  value: Gray, settings: ReadSettings, ocr: Ocr, cfg: PipelineConfig, whitelist = cfg.cell.whitelist,
) {
  const c = cfg.cell;
  const step = c.textHeight / settings.textHeight;
  const shift = step / 2 - 0.5;
  const scaled = warp(value, { a: step, b: 0, c: shift, d: 0, e: step, f: shift },
    Math.round(value.width / step), Math.round(value.height / step));
  const prepared = stretchContrast(gaussianBlur(scaled, settings.blurSigma), settings.whitePoint);
  const words = await ocr.recognize(prepared, { psm: c.psm, whitelist });
  return {
    text: words.map((w) => w.text).join(''),
    confidence: words.length > 0 ? Math.min(...words.map((w) => w.confidence)) : 0,
  };
}

/** Cuts the cell out of the full image along its own text line. */
function extractStrip(image: Gray, cell: CellLocation, textHeight: number, cfg: PipelineConfig): Gray {
  const { along, origin } = cell;
  const step = cell.textHeight / textHeight;
  const { halfHeight, marginLeft } = cfg.cell;
  const width = Math.round((cell.width + marginLeft) * textHeight);
  const height = Math.round(2 * halfHeight * textHeight);
  const left = -marginLeft * cell.textHeight;
  const top = -halfHeight * cell.textHeight;
  const strip = warp(image, {
    a: along.x * step, b: -along.y * step, c: origin.x + along.x * left - along.y * top,
    d: along.y * step, e: along.x * step, f: origin.y + along.y * left + along.x * top,
  }, width, height);
  return removeStreaks(flattenBackground(strip, textHeight * 0.6), cfg.cell.streakPercentile);
}

interface Blob { x0: number; y0: number; x1: number; y1: number }

interface Ink {
  /** Marks of one entry, from left to right. */
  blobs: Blob[];
  /** Middle of the text line, px in the strip. */
  line: number;
  /** How far below the middle of the strip the line is, px. */
  shift: number;
}

const heightOf = (b: Blob) => b.y1 - b.y0;

/** Finds the entry nearest the column; drops other rows, units and specks. */
function findInk(strip: Gray, cfg: PipelineConfig): Ink | undefined {
  const c = cfg.cell;
  const th = c.textHeight;
  const smooth = gaussianBlur(strip, 1);
  const { threshold, dark, light } = otsu(smooth);
  if (light - dark < c.minContrast) return undefined;

  const middle = strip.height / 2;
  const all = findBlobs(smooth, threshold).sort((p, q) => p.x0 - q.x0);
  const isDigit = (b: Blob) => heightOf(b) > 0.65 * th;
  const centerOf = (b: Blob) => (b.y0 + b.y1) / 2;
  // Digits near the middle define the line; everything else follows it.
  const onLine = all.filter((b) => isDigit(b) && Math.abs(centerOf(b) - middle) < c.maxShift * th);
  if (onLine.length === 0) return undefined;
  const line = median(onLine.map(centerOf));

  const blobs = all.filter((b) => b.y1 > line - 0.4 * th && b.y0 < line + 0.55 * th
    && Math.max(b.x1 - b.x0, heightOf(b)) > 0.15 * th);
  const groups: Blob[][] = [];
  let right = -Infinity;
  for (const b of blobs) {
    if (b.x0 - right > c.wordGap * th) groups.push([]);
    groups.at(-1)!.push(b);
    right = Math.max(right, b.x1);
  }
  const expected = c.marginLeft * th;
  const group = groups
    .filter((g) => g.some(isDigit))
    .sort((p, q) => Math.abs(p[0]!.x0 - expected) - Math.abs(q[0]!.x0 - expected))[0];
  return group && { blobs: group, line, shift: line - middle };
}

interface IsolatedNumber {
  image: Gray;
  glyphs: Glyph[];
  /** Digit-sized or smaller marks that are not commas: digits, "<", "*". */
  marks: number;
  commas: number;
  cutOff: boolean;
}

/** Cuts one number out of the strip and describes its marks. */
function cutNumber(strip: Gray, blobs: Blob[], line: number, cfg: PipelineConfig): IsolatedNumber {
  const th = cfg.cell.textHeight;
  // Specks at either end go; anything large enough to be a broken digit stays.
  const isPart = (b: Blob) => heightOf(b) > 0.35 * th;
  const kept = blobs.slice(Math.max(0, blobs.findIndex(isPart)), blobs.findLastIndex(isPart) + 1 || undefined);
  const isComma = (b: Blob) => heightOf(b) < 0.55 * th && b.x1 - b.x0 < 0.45 * th && b.y0 > line + 0.1 * th;
  const x0 = Math.max(0, Math.min(...kept.map((b) => b.x0)) - 2);
  const x1 = Math.min(strip.width, Math.max(...kept.map((b) => b.x1)) + 3);
  const y0 = Math.max(0, Math.round(line - 0.62 * th));
  const y1 = Math.min(strip.height, Math.round(line + 0.8 * th));
  const smooth = gaussianBlur(strip, 1);
  return {
    image: pad(crop(strip, x0, y0, x1 - x0, y1 - y0), Math.round(cfg.cell.padding * th)),
    glyphs: kept.filter((b) => heightOf(b) > 0.65 * th).map((b) => makeGlyph(smooth, b.x0, b.y0, b.x1, b.y1)),
    marks: kept.filter((b) => isPart(b) && !isComma(b)).length,
    commas: kept.filter(isComma).length,
    cutOff: kept.some((b) => b.x0 === 0 || b.x1 === strip.width - 1),
  };
}

function pad(src: Gray, border: number): Gray {
  const out = createGray(src.width + 2 * border, src.height + 2 * border);
  for (let y = 0; y < src.height; y++) {
    out.data.set(src.data.subarray(y * src.width, (y + 1) * src.width), (y + border) * out.width + border);
  }
  return out;
}

/** Bounding boxes of connected dark areas. */
function findBlobs(src: Gray, threshold: number): Blob[] {
  const { width, height, data } = src;
  const seen = new Uint8Array(data.length);
  const blobs: Blob[] = [];
  const stack: number[] = [];
  for (let start = 0; start < data.length; start++) {
    if (seen[start] || data[start]! > threshold) continue;
    const blob = { x0: width, y0: height, x1: 0, y1: 0 };
    seen[start] = 1;
    stack.push(start);
    while (stack.length > 0) {
      const i = stack.pop()!;
      const x = i % width;
      const y = (i - x) / width;
      blob.x0 = Math.min(blob.x0, x);
      blob.x1 = Math.max(blob.x1, x);
      blob.y0 = Math.min(blob.y0, y);
      blob.y1 = Math.max(blob.y1, y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const [nx, ny] = [x + dx, y + dy];
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const n = ny * width + nx;
          if (!seen[n] && data[n]! <= threshold) {
            seen[n] = 1;
            stack.push(n);
          }
        }
      }
    }
    blobs.push(blob);
  }
  return blobs;
}
