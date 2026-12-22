import type { Ranges } from '../insights/assess.ts';
import { config } from '../pipeline/config.ts';
import type { CellResult } from '../pipeline/extract.ts';
import type { Gray } from '../pipeline/image.ts';
import { issueKeys, t } from './i18n.ts';
import {
  confirmedRanges, confirmedValues, isAcceptable, rangeState, reviewIssues, type Inputs, type RangeInput,
} from './review-logic.ts';

function toCanvas(image: Gray): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const pixels = new ImageData(image.width, image.height);
  image.data.forEach((v, i) => pixels.data.set([v, v, v, 255], i * 4));
  canvas.getContext('2d')!.putImageData(pixels, 0, 0);
  canvas.setAttribute('aria-hidden', 'true');
  return canvas;
}

interface Row {
  cell: CellResult;
  item: HTMLElement;
  input: HTMLInputElement;
  limits: [HTMLInputElement, HTMLInputElement];
  rangeLabel: HTMLElement;
  error: HTMLElement;
  why: HTMLElement;
}

const rangeOf = (row: Row): RangeInput => [row.limits[0].value, row.limits[1].value];

/** The editable list on the confirmation screen. */
export class Review {
  private cells: CellResult[] = [];
  private rows: Row[] = [];
  private readonly list: HTMLElement;
  private readonly summary: HTMLElement;

  constructor(list: HTMLElement, summary: HTMLElement) {
    this.list = list;
    this.summary = summary;
  }

  show(cells: CellResult[]): void {
    this.cells = cells;
    this.rows = cells.map((cell) => this.createRow(cell));
    this.list.replaceChildren(...this.rows.map((r) => r.item));
    this.update();
  }

  /** Drops the values and cell images from memory. */
  clear(): void {
    this.show([]);
  }

  /** Refreshes notes and texts; what the user typed is kept. */
  update(): void {
    const issues = reviewIssues(this.cells, this.inputs(), config.validate);
    let open = 0;
    for (const row of this.rows) {
      const { cell, item, input, limits, rangeLabel, why } = row;
      const notes = issues.get(cell.param)!.map((i) => t(issueKeys[i]));
      const range = rangeState(cell, rangeOf(row));
      if (range === 'doubtful') notes.push(t('rangeDoubtful'));
      if (range === 'missing' && input.value.trim() !== '') notes.push(t('rangeMissing'));
      if (notes.length > 0) open++;
      item.classList.toggle('flagged', notes.length > 0);
      why.textContent = [...new Set(notes)].join('; ');
      rangeLabel.textContent = t('range');
      limits[0].setAttribute('aria-label', t('rangeLow', { param: cell.param }));
      limits[1].setAttribute('aria-label', t('rangeHigh', { param: cell.param }));
      if (!row.error.hidden) this.validate(row);
    }
    this.summary.textContent = open === 0 ? t('summaryOk') : t('summaryCheck', { n: open });
  }

  /** What to save, or null after pointing the user to a mistake. */
  confirm(): { values: Inputs; ranges: Ranges } | null {
    const wrong = this.rows.map((row) => this.validate(row)).find((field) => field !== null);
    if (wrong) {
      wrong.focus();
      return null;
    }
    const values = confirmedValues(this.cells, this.inputs());
    const ranges = Object.fromEntries(this.rows.map((r) => [r.cell.param, rangeOf(r)]));
    return { values, ranges: confirmedRanges(values, ranges) };
  }

  private inputs(): Inputs {
    return Object.fromEntries(this.rows.map((r) => [r.cell.param, r.input.value]));
  }

  /** Shows or clears the error of a row. Returns the field to correct. */
  private validate(row: Row): HTMLInputElement | null {
    const { cell, input, limits, error, why } = row;
    const valueOk = isAcceptable(input.value);
    const rangeOk = rangeState(cell, rangeOf(row)) !== 'invalid';
    const mark = (field: HTMLInputElement, ok: boolean) => {
      field.setAttribute('aria-invalid', String(!ok));
      field.setAttribute('aria-describedby', ok ? why.id : `${error.id} ${why.id}`);
    };
    mark(input, valueOk);
    for (const limit of limits) mark(limit, rangeOk);
    error.hidden = valueOk && rangeOk;
    error.textContent = valueOk ? t('rangeInvalid') : t('invalidValue');
    return valueOk ? (rangeOk ? null : limits[0]) : input;
  }

  private createRow(cell: CellResult): Row {
    const id = `value-${cell.param}`;
    const item = document.createElement('li');
    const label = document.createElement('label');
    label.className = 'name';
    label.htmlFor = id;
    label.textContent = cell.param;
    const picture = document.createElement('span');
    picture.className = 'picture';
    if (cell.image) picture.append(toCanvas(cell.image));
    const input = document.createElement('input');
    Object.assign(input, { id, type: 'text', inputMode: 'decimal', autocomplete: 'off', value: cell.value ?? '' });
    const error = document.createElement('span');
    Object.assign(error, { id: `${id}-error`, className: 'error', hidden: true });
    const why = document.createElement('span');
    Object.assign(why, { id: `${id}-why`, className: 'why' });

    const rangeLabel = document.createElement('span');
    const rangePicture = document.createElement('span');
    rangePicture.className = 'picture';
    if (cell.range.image) rangePicture.append(toCanvas(cell.range.image));
    const limits = [cell.range.low, cell.range.high].map((value) => {
      const field = document.createElement('input');
      return Object.assign(field, { type: 'text', inputMode: 'decimal', autocomplete: 'off', value: value ?? '' });
    }) as [HTMLInputElement, HTMLInputElement];
    const range = document.createElement('div');
    range.className = 'range';
    range.append(rangeLabel, rangePicture, limits[0], '–', limits[1]);
    item.append(label, picture, input, range, error, why);

    const row: Row = { cell, item, input, limits, rangeLabel, error, why };
    this.validate(row);
    // Report a mistake when the user leaves the field, clear it while typing.
    // Moving between the two limits is not leaving: one is still empty then.
    for (const field of [input, ...limits]) {
      field.addEventListener('input', () => this.update());
      field.addEventListener('blur', (event) => {
        if (!limits.includes(event.relatedTarget as HTMLInputElement)) this.validate(row);
      });
    }
    return row;
  }
}
