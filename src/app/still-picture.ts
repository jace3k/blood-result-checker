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
  /** The picture, px, and its size on screen in units of the square stage. */
  private size = { width: 1, height: 1, across: 1, down: 1 };

  constructor(stage: HTMLElement) {
    this.stage = stage;
  }

  show(picture: ImageBitmap): void {
    this.clear();
    const { width, height } = picture;
    // Fills the square like the camera picture does, cut at the longer side.
    const shorter = Math.min(width, height);
    this.size = { width, height, across: width / shorter, down: height / shorter };
    const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    this.entries = document.createElementNS(SVG, 'svg');
    this.entries.setAttribute('viewBox', `0 0 ${width} ${height}`);
    this.layer = document.createElement('div');
    this.layer.className = 'still';
    this.layer.style.width = `${this.size.across * 100}%`;
    this.layer.style.height = `${this.size.down * 100}%`;
    this.place(1, 0.5, 0.5);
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
    const { width, height, across, down } = this.size;
    const xs = area.map((p) => p.x / width);
    const ys = area.map((p) => p.y / height);
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const fit = 0.92 / Math.max((right - left) * across, (bottom - top) * down);
    // A table larger than the square is shown smaller, up to the whole picture.
    this.place(Math.max(1 / Math.max(across, down), Math.min(MAX_ZOOM, fit)), (left + right) / 2, (top + bottom) / 2);
  }

  /** Puts a point of the picture, as fractions, in the middle of the stage. */
  private place(zoom: number, x: number, y: number): void {
    const { across, down } = this.size;
    const shift = (at: number, length: number) => {
      const shown = zoom * length;
      // Never show anything beyond the picture's edge, unless it is too short.
      const offset = shown <= 1 ? (1 - shown) / 2 : Math.min(0, Math.max(1 - shown, 0.5 - shown * at));
      return (offset / length) * 100;
    };
    this.layer!.style.transform = `translate(${shift(x, across)}%, ${shift(y, down)}%) scale(${zoom})`;
  }
}
