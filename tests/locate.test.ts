import { describe, expect, it } from 'vitest';
import { config } from '../src/pipeline/config.ts';
import { interpretWords, type Detection } from '../src/pipeline/detect.ts';
import { locateCells } from '../src/pipeline/locate.ts';
import type { Word } from '../src/pipeline/ocr.ts';
import { PARAMS } from '../src/pipeline/params.ts';

const SPACING = 30;
const rowY = (i: number) => 200 + i * SPACING;

function word(text: string, x: number, y: number): Word {
  return { text, confidence: 90, x0: x, x1: x + text.length * 11, y0: y - 7, y1: y + 7 };
}

/** Words of a report; `bend` moves everything right of the names down. */
function page(options: { bend?: (i: number) => number; skip?: string[]; headers?: boolean } = {}): Word[] {
  const { bend = () => 0, skip = [], headers = true } = options;
  const words = headers
    ? [word('Parametr', 100, 150), word('Wynik', 300, 150 + bend(-1)), word('Jednostki', 430, 150 + bend(-1))] : [];
  PARAMS.forEach((p, i) => {
    if (!skip.includes(p)) words.push(word(p, 100, rowY(i)));
    words.push(word('12,3', 300, rowY(i) + bend(i)), word('fl', 430, rowY(i) + bend(i)), word('10,0', 560, rowY(i) + bend(i)));
  });
  return words;
}

const detection = (words: Word[]): Detection => ({
  ...interpretWords(words, config), words, width: 900, height: 900,
  toImage: { a: 1, b: 0, c: 0, d: 0, e: 1, f: 0 },
});
const locate = (words: Word[]) => locateCells(detection(words), config);

describe('interpretWords', () => {
  it('needs five aligned names', () => {
    const names = page().filter((w) => (PARAMS as readonly string[]).includes(w.text));
    expect(interpretWords(names.slice(0, 4), config).found).toBe(false);
    expect(interpretWords(names.slice(0, 5), config).found).toBe(true);
  });
  it('ignores names that are scattered over the page', () => {
    const names = page().filter((w) => (PARAMS as readonly string[]).includes(w.text)).slice(0, 6);
    const scattered = names.map((w, i) => ({ ...w, x0: w.x0 + i * i * 60, x1: w.x1 + i * i * 60 }));
    expect(interpretWords(scattered, config).found).toBe(false);
  });
  it('uses the order of rows to settle a misread name', () => {
    const words = page().map((w) => (w.text === 'MCV' ? { ...w, text: 'MCY' } : w));
    const name = interpretWords(words, config).names.find((n) => PARAMS[n.index] === 'MCV');
    expect(name?.y).toBe(rowY(4));
  });
  it('joins a name that OCR split', () => {
    const words = page({ skip: ['RDW-CV'] });
    words.push(word('RDW', 100, rowY(7)), word('-CV', 135, rowY(7)));
    expect(interpretWords(words, config).names).toHaveLength(PARAMS.length);
  });
});

describe('locateCells', () => {
  it('finds all cells of a flat page', () => {
    const cells = locate(page());
    expect(cells.map((c) => c.param)).toEqual([...PARAMS]);
    cells.forEach((c, i) => {
      expect(c.origin.x).toBeCloseTo(300);
      expect(c.origin.y).toBeCloseTo(rowY(i));
      expect(c.rowInferred || c.columnInferred).toBe(false);
    });
  });
  it('follows lines that bend by more than a row', () => {
    const bend = (i: number) => 10 + i * 3;
    locate(page({ bend })).forEach((c, i) => expect(Math.abs(c.origin.y - rowY(i) - bend(i))).toBeLessThan(3));
  });
  it('interpolates a missed row and marks it', () => {
    const cell = locate(page({ skip: ['HCT'] })).find((c) => c.param === 'HCT')!;
    expect(cell.origin.y).toBeCloseTo(rowY(3));
    expect(cell.rowInferred).toBe(true);
  });
  it('does not invent rows the report leaves out', () => {
    // Without the NRBC rows, PLT directly follows RDW-SD.
    const shorter = page().filter((w) => {
      const i = Math.round((w.y0 + 7 - 200) / SPACING);
      return i !== 9 && i !== 10;
    }).map((w) => (w.y0 > rowY(10) ? { ...w, y0: w.y0 - 2 * SPACING, y1: w.y1 - 2 * SPACING } : w));
    const params = locate(shorter).map((c) => c.param);
    expect(params).not.toContain('NRBC#');
    expect(params).not.toContain('NRBC%');
    expect(params).toHaveLength(15);
  });
  it('marks the column when the header is missing', () => {
    const cells = locate(page({ headers: false }));
    expect(cells).toHaveLength(PARAMS.length);
    expect(cells.every((c) => c.columnInferred && Math.abs(c.origin.x - 300) < 1)).toBe(true);
  });
});
