import type { PipelineConfig } from './config.ts';
import {
  localSpacing, median, midY, predictRowY, rowSpacing, type Detection, type Header, type NameHit,
} from './detect.ts';
import { apply, type Point } from './image.ts';
import { PARAMS, type Param } from './params.ts';

/** Where the value of one parameter is printed, in image pixels. */
export interface CellLocation {
  param: Param;
  /** Middle of the left side of the value. */
  origin: Point;
  /** Unit vector along the text line. */
  along: Point;
  textHeight: number;
  /** Room for the value, th. */
  width: number;
  /** The name was not read; the row was placed between its neighbours. */
  rowInferred: boolean;
  /** The "Wynik" header was not read; the first column of numbers was used. */
  columnInferred: boolean;
}

/** From the name of a row to its value, in detection-frame pixels. */
interface Offset { index: number; dx: number; dy: number }

export function locateCells(det: Detection, cfg: PipelineConfig): CellLocation[] {
  const { wynik, jednostki } = det.headers;
  const rows = completeRows(det.names, cfg);
  const start = startOffset(det, rows, wynik, 0);
  if (!start) return [];
  const headerWidth = wynik && jednostki ? jednostki.left - wynik.left : undefined;
  // The unit column moves with the value column under perspective.
  return followColumn(det, rows, start, cfg, (dx, th) =>
    (headerWidth ? (headerWidth * (dx / start.offset.dx)) / th - 0.4 : cfg.cell.defaultWidth));
}

/** Where the reference ranges are printed. Rows without one may be included. */
export function locateRanges(det: Detection, cfg: PipelineConfig): CellLocation[] {
  const { reference, jednostki } = det.headers;
  const rows = completeRows(det.names, cfg);
  // Without its header, the column is the first one of numbers after the units.
  if (!reference && !jednostki) return [];
  const start = startOffset(det, rows, reference, jednostki ? jednostki.right - rows[0]!.row.x : 0);
  return start ? followColumn(det, rows, start, cfg, () => cfg.range.width) : [];
}

function followColumn(
  det: Detection, rows: { row: NameHit; inferred: boolean }[], start: { offset: Offset; inferred: boolean },
  cfg: PipelineConfig, widthOf: (dx: number, textHeight: number) => number,
): CellLocation[] {
  const offsets = traceColumn(det, rows, start.offset, cfg);
  return rows.map(({ row, inferred }) => {
    const o = offsetAt(offsets, row.index) ?? { ...start.offset, index: row.index };
    // Neighbouring names give a steadier text height than a single word.
    const th = median(rows.filter((r) => !r.inferred && Math.abs(r.row.index - row.index) <= 3)
      .map((r) => r.row.height)) || det.textHeight;
    const name = apply(det.toImage, { x: row.x, y: row.y });
    const value = apply(det.toImage, { x: row.x + o.dx, y: row.y + o.dy });
    const distance = Math.hypot(value.x - name.x, value.y - name.y);
    const scale = Math.hypot(det.toImage.a, det.toImage.d);
    return {
      param: PARAMS[row.index]!,
      origin: value,
      along: { x: (value.x - name.x) / distance, y: (value.y - name.y) / distance },
      textHeight: th * scale,
      width: widthOf(o.dx, th),
      rowInferred: inferred,
      columnInferred: start.inferred,
    };
  });
}

/** Adds rows whose names were missed but whose place is certain. */
function completeRows(names: NameHit[], cfg: PipelineConfig): { row: NameHit; inferred: boolean }[] {
  const out: { row: NameHit; inferred: boolean }[] = [];
  const first = names[0]!.index;
  const last = names.at(-1)!.index;
  for (let index = 0; index < PARAMS.length; index++) {
    const known = names.find((n) => n.index === index);
    if (known) {
      out.push({ row: known, inferred: false });
      continue;
    }
    if (first - index > cfg.locate.maxExtrapolatedRows || index - last > cfg.locate.maxExtrapolatedRows) continue;
    const y = predictRowY(names, index);
    if (y === undefined) continue;
    out.push({ row: { index, y, x: edgeX(names, y), height: median(names.map((n) => n.height)) }, inferred: true });
  }
  return out;
}

/** Left edge of the names at height y, from the nearest names. */
function edgeX(names: NameHit[], y: number): number {
  const near = [...names].sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y)).slice(0, 4);
  return median(near.map((n) => n.x));
}

const isNumber = (text: string): boolean => {
  const digits = text.replace(/[^0-9]/g, '').length;
  return digits > 0 && digits + (text.match(/[.,]/g)?.length ?? 0) >= text.length * 0.6;
};

/** Offset of a column at its header, or judged by its numbers without one. */
function startOffset(
  det: Detection, rows: { row: NameHit }[], header: Header | undefined, minDx: number,
): { offset: Offset; inferred: boolean } | undefined {
  const { parametr } = det.headers;
  if (header) {
    const names = rows.map((r) => r.row);
    const x = parametr?.left ?? edgeX(names, header.y);
    return {
      offset: { index: -1, dx: header.left - x, dy: parametr ? header.y - parametr.y : 0 },
      inferred: false,
    };
  }
  // No header: the numbers closest to the names, if most rows agree on them.
  const nearest: Offset[] = [];
  for (const { row } of rows) {
    const word = det.words
      .filter((w) => isNumber(w.text) && Math.abs(midY(w) - row.y) < 0.6 * row.height && w.x0 > row.x + Math.max(minDx, 2 * row.height))
      .sort((a, b) => a.x0 - b.x0)[0];
    if (word) nearest.push({ index: row.index, dx: word.x0 - row.x, dy: midY(word) - row.y });
  }
  const dx = median(nearest.map((o) => o.dx));
  const agreeing = nearest.filter((o) => Math.abs(o.dx - dx) < 2 * det.textHeight);
  if (agreeing.length < Math.max(3, rows.length / 2)) return undefined;
  return { offset: { index: -1, dx, dy: median(agreeing.map((o) => o.dy)) }, inferred: true };
}

/**
 * Follows the column downwards, row by row. Tilt, perspective and folds change
 * the offset gradually, so each row starts from what the rows above it showed.
 * Only positions are taken from these words, never their text.
 */
function traceColumn(
  det: Detection, rows: { row: NameHit }[], start: Offset, cfg: PipelineConfig,
): Offset[] {
  const known = rows.map((r) => r.row);
  const numbers = det.words.filter((w) => isNumber(w.text));
  const trace: Offset[] = [start];
  for (const { row } of rows) {
    const recent = trace.slice(-3);
    const dx = median(recent.map((o) => o.dx));
    const dy = median(recent.map((o) => o.dy));
    const maxX = cfg.locate.columnTolerance * det.textHeight;
    const maxY = cfg.locate.lineTolerance * localSpacing(known, row.index);
    const best = numbers
      .map((w) => ({ index: row.index, dx: w.x0 - row.x, dy: midY(w) - row.y }))
      .filter((o) => Math.abs(o.dx - dx) < maxX && Math.abs(o.dy - dy) < maxY)
      .sort((a, b) => Math.abs(a.dx - dx) - Math.abs(b.dx - dx))[0];
    if (best) trace.push(best);
  }
  // Drop rows that disagree with both neighbours, such as a stain read as "1".
  const limit = 0.25 * rowSpacing(known);
  return trace.filter((o, i) => {
    const near = trace.slice(Math.max(0, i - 2), i + 3).filter((n) => n !== o);
    return near.length === 0 || Math.abs(o.dy - median(near.map((n) => n.dy))) < limit;
  });
}

/** Offset of a row: measured, or interpolated between the nearest measured. */
function offsetAt(offsets: Offset[], index: number): Offset | undefined {
  const before = offsets.filter((o) => o.index <= index).at(-1);
  const after = offsets.find((o) => o.index >= index);
  if (!before || !after) {
    const edge = before ?? after;
    return edge && { ...edge, index };
  }
  // Left edges differ between values, so smooth them over nearby rows.
  const near = offsets.filter((o) => Math.abs(o.index - index) <= 2);
  const dx = near.length > 0 ? median(near.map((o) => o.dx)) : (before.dx + after.dx) / 2;
  if (before === after) return { index, dx, dy: before.dy };
  const t = (index - before.index) / (after.index - before.index);
  return { index, dx, dy: before.dy + (after.dy - before.dy) * t };
}
