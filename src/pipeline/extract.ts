import type { PipelineConfig } from './config.ts';
import { detectTable, refineDetection, type Detection } from './detect.ts';
import { findOddGlyphs, type GlyphSample } from './glyphs.ts';
import { apply, type Gray, type Point } from './image.ts';
import { locateCells, locateRanges, type CellLocation } from './locate.ts';
import type { Ocr } from './ocr.ts';
import { PARAMS, type Param } from './params.ts';
import { readCell, readRange, type RangeReading, type ReadIssue } from './read-cell.ts';
import { checkFormulas, type FormulaCheck } from './validate.ts';

export type Issue =
  | ReadIssue
  /** The row was not located on the page. */
  | 'not-found'
  /** The row was located, but its name was not read. */
  | 'row-inferred'
  /** The value column was located without its header. */
  | 'column-inferred'
  /** A digit looks like a different digit elsewhere on the page. */
  | 'odd-digit'
  /** The value takes part in a formula that does not hold. */
  | 'formula-mismatch';

export interface CellResult {
  param: Param;
  /** As printed, with a decimal comma. Null when missing or unreadable. */
  value: string | null;
  rawText: string;
  confidence: number;
  /** Empty when nothing suggests a problem. */
  issues: Issue[];
  image: Gray | null;
  /** The lab's reference range for this row. */
  range: Omit<RangeReading, 'glyphs'>;
}

export interface Extraction {
  tableFound: boolean;
  /** One entry per parameter, in printed order. */
  cells: CellResult[];
  checks: FormulaCheck[];
  detection: Detection;
  locations: CellLocation[];
}

/** What to show while reading. Positions are in px of the image. */
export type ExtractProgress =
  /** The table was found; `area` holds points at its edges. */
  | { type: 'located'; area: Point[] }
  /** Row number `row`, from 1, is being read now; one outline per entry. */
  | { type: 'row'; row: number; total: number; entries: Point[][] };

/** Corners of the box an entry is expected in. */
function outline({ origin, along, textHeight: th }: CellLocation, width: number): Point[] {
  const at = (x: number, y: number) => ({
    x: origin.x + along.x * x * th - along.y * y * th, y: origin.y + along.y * x * th + along.x * y * th,
  });
  return [at(-0.4, -0.85), at(width, -0.85), at(width, 0.85), at(-0.4, 0.85)];
}

/** The whole pipeline for one still image. */
export async function extractTable(
  image: Gray, ocr: Ocr, cfg: PipelineConfig, onProgress: (progress: ExtractProgress) => void = () => {},
): Promise<Extraction> {
  let detection = await detectTable(image, ocr, cfg);
  if (detection.found) detection = await refineDetection(image, detection, ocr, cfg);
  const locations = detection.found ? locateCells(detection, cfg) : [];

  const rangeLocations = detection.found ? locateRanges(detection, cfg) : [];
  // Entries are narrower than their columns, which reach to the next one.
  const valueOutline = (l: CellLocation) => outline(l, Math.min(l.width, 5));
  const rangeOutline = (l: CellLocation) => outline(l, Math.min(l.width, 10));
  if (detection.found) {
    const names = detection.names.map((n) => apply(detection.toImage, n));
    onProgress({ type: 'located', area: [...names, ...locations.flatMap(valueOutline), ...rangeLocations.flatMap(rangeOutline)] });
  }
  const noRange = { low: null, high: null, doubtful: true, image: null };

  const cells: CellResult[] = [];
  const samples: GlyphSample[] = [];
  for (const param of PARAMS) {
    const location = locations.find((l) => l.param === param);
    const rangeLocation = rangeLocations.find((l) => l.param === param);
    if (detection.found) {
      onProgress({
        type: 'row', row: cells.length + 1, total: PARAMS.length,
        entries: [...(location ? [valueOutline(location)] : []), ...(rangeLocation ? [rangeOutline(rangeLocation)] : [])],
      });
    }
    if (!location) {
      cells.push({ param, value: null, rawText: '', confidence: 0, issues: ['not-found'], image: null, range: { ...noRange } });
      continue;
    }
    const { glyphs, ...reading } = await readCell(image, location, ocr, cfg);
    const digits = reading.value?.replace(',', '') ?? '';
    glyphs.forEach((glyph, i) => samples.push({ cell: cells.length, digit: digits[i]!, glyph }));
    const issues: Issue[] = [...reading.issues];
    if (location.rowInferred) issues.push('row-inferred');
    if (location.columnInferred) issues.push('column-inferred');
    const { glyphs: rangeGlyphs = [], ...range } = rangeLocation
      ? await readRange(image, rangeLocation, ocr, cfg) : { ...noRange, glyphs: [] };
    for (const limit of rangeGlyphs) {
      const limitDigits = limit.text.replace(',', '');
      limit.glyphs.forEach((glyph, i) =>
        samples.push({ cell: PARAMS.length + cells.length, digit: limitDigits[i]!, glyph }));
    }
    cells.push({ param, ...reading, issues, range });
  }

  for (const index of findOddGlyphs(samples, cfg.glyphs)) {
    if (index < PARAMS.length) cells[index]!.issues.push('odd-digit');
    else cells[index - PARAMS.length]!.range.doubtful = true;
  }

  const values = Object.fromEntries(cells.map((c) => [c.param, c.value]));
  const checks = checkFormulas(values, cfg.validate.relativeTolerance);
  for (const check of checks.filter((c) => !c.ok)) {
    for (const cell of cells) {
      const involved = cell.param === check.target || check.inputs.includes(cell.param);
      if (involved && !cell.issues.includes('formula-mismatch')) cell.issues.push('formula-mismatch');
    }
  }
  return { tableFound: detection.found, cells, checks, detection, locations };
}
