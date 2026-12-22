import type { ExtractProgress } from '../pipeline/extract.ts';
import type { Point } from '../pipeline/image.ts';

const SVG = 'http://www.w3.org/2000/svg';
/** Longest side of the preview, px: sharp enough when zoomed in. */
const MAX_SIDE = 1800;
const MAX_ZOOM = 4;

/**
 * The picture being read, inside a `.stage`. Moves in on the table once it is
 * located and lights up each entry as it is read. Lives in memory only.
 */
export class StillPicture {
  private readonly stage: HTMLElement;
  private layer: HTMLElement | null = null;
  private entries: SVGElement | null = null;
  private size = { width: 1, height: 1 };

  constructor(stage: HTMLElement) {
    this.stage = stage;
  }

  show(picture: ImageBitmap): void {
    this.clear();
    const { width, height } = picture;
    this.size = { width, height };
    this.stage.style.setProperty('--ratio', String(width / height));
    const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    this.entries = document.createElementNS(SVG, 'svg');
    this.entries.setAttribute('viewBox', `0 0 ${width} ${height}`);
    this.layer = document.createElement('div');
    this.layer.className = 'still';
    this.layer.append(canvas, this.entries);
    this.stage.append(this.layer);
  }

  update(progress: ExtractProgress): void {
    if (!this.layer || !this.entries) return;
    if (progress.type === 'located') {
      this.zoomTo(progress.area);
      return;
    }
    for (const entry of this.entries.querySelectorAll('.current')) entry.classList.remove('current');
    for (const corners of progress.entries) {
      const shape = document.createElementNS(SVG, 'polygon');
      shape.setAttribute('points', corners.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));
      shape.setAttribute('class', 'current');
      this.entries.append(shape);
    }
  }

  clear(): void {
    this.layer?.remove();
    this.layer = null;
    this.entries = null;
  }

  private zoomTo(area: Point[]): void {
    const xs = area.map((p) => p.x / this.size.width);
    const ys = area.map((p) => p.y / this.size.height);
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const zoom = Math.max(1, Math.min(MAX_ZOOM, 0.9 / Math.max(right - left, bottom - top)));
    // Centre the table, but never show anything beyond the picture's edge.
    const shift = (from: number, to: number) => Math.min(0, Math.max(1 - zoom, 0.5 - (zoom * (from + to)) / 2)) * 100;
    this.layer!.style.transform = `translate(${shift(left, right)}%, ${shift(top, bottom)}%) scale(${zoom})`;
  }
}
