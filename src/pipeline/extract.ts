import type { PipelineConfig } from './config.ts';
import { detectTable, refineDetection, type Detection } from './detect.ts';
import { findOddGlyphs, type GlyphSample } from './glyphs.ts';
import type { Gray } from './image.ts';
import { locateCells, type CellLocation } from './locate.ts';
import type { Ocr } from './ocr.ts';
import { PARAMS, type Param } from './params.ts';
import { readCell, type ReadIssue } from './read-cell.ts';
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
}

export interface Extraction {
  tableFound: boolean;
  /** One entry per parameter, in printed order. */
  cells: CellResult[];
  checks: FormulaCheck[];
  detection: Detection;
  locations: CellLocation[];
}

/** The whole pipeline for one still image. */
export async function extractTable(image: Gray, ocr: Ocr, cfg: PipelineConfig): Promise<Extraction> {
  let detection = await detectTable(image, ocr, cfg);
  if (detection.found) detection = await refineDetection(image, detection, ocr, cfg);
  const locations = detection.found ? locateCells(detection, cfg) : [];

  const cells: CellResult[] = [];
  const samples: GlyphSample[] = [];
  for (const param of PARAMS) {
    const location = locations.find((l) => l.param === param);
    if (!location) {
      cells.push({ param, value: null, rawText: '', confidence: 0, issues: ['not-found'], image: null });
      continue;
    }
    const { glyphs, ...reading } = await readCell(image, location, ocr, cfg);
    const digits = reading.value?.replace(',', '') ?? '';
    glyphs.forEach((glyph, i) => samples.push({ cell: cells.length, digit: digits[i]!, glyph }));
    const issues: Issue[] = [...reading.issues];
    if (location.rowInferred) issues.push('row-inferred');
    if (location.columnInferred) issues.push('column-inferred');
    cells.push({ param, ...reading, issues });
  }

  for (const index of findOddGlyphs(samples, cfg.glyphs)) cells[index]!.issues.push('odd-digit');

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
