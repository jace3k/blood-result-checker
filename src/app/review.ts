import { config } from '../pipeline/config.ts';
import type { CellResult } from '../pipeline/extract.ts';
import type { Gray } from '../pipeline/image.ts';
import type { Param } from '../pipeline/params.ts';
import { issueKeys, t } from './i18n.ts';
import { confirmedValues, isAcceptable, reviewIssues, type Inputs } from './review-logic.ts';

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

interface Row { param: Param; item: HTMLElement; input: HTMLInputElement; error: HTMLElement; why: HTMLElement }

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
    for (const { param, item, error, why } of this.rows) {
      const found = issues.get(param)!;
      if (found.length > 0) open++;
      item.classList.toggle('flagged', found.length > 0);
      why.textContent = [...new Set(found.map((i) => t(issueKeys[i])))].join('; ');
      error.textContent = t('invalidValue');
    }
    this.summary.textContent = open === 0 ? t('summaryOk') : t('summaryCheck', { n: open });
  }

  /** The values to save, or null after pointing the user to a mistake. */
  confirm(): Inputs | null {
    for (const row of this.rows) this.validate(row);
    const wrong = this.rows.find((r) => !isAcceptable(r.input.value));
    if (wrong) {
      wrong.input.focus();
      return null;
    }
    return confirmedValues(this.cells, this.inputs());
  }

  private inputs(): Inputs {
    return Object.fromEntries(this.rows.map((r) => [r.param, r.input.value]));
  }

  private validate({ input, error, why }: Row): void {
    const ok = isAcceptable(input.value);
    input.setAttribute('aria-invalid', String(!ok));
    input.setAttribute('aria-describedby', ok ? why.id : `${error.id} ${why.id}`);
    error.hidden = ok;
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
    item.append(label, picture, input, error, why);

    const row: Row = { param: cell.param, item, input, error, why };
    this.validate(row);
    // Report a mistake when the user leaves the field, clear it while typing.
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') this.validate(row);
      this.update();
    });
    input.addEventListener('blur', () => this.validate(row));
    return row;
  }
}
