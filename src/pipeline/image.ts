/** Greyscale image helpers. Plain arrays only, so Node and browsers agree. */
export interface Gray {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

/** x' = a*x + b*y + c, y' = d*x + e*y + f */
export interface Affine { a: number; b: number; c: number; d: number; e: number; f: number }

export interface Point { x: number; y: number }

export const apply = (m: Affine, p: Point): Point => ({
  x: m.a * p.x + m.b * p.y + m.c,
  y: m.d * p.x + m.e * p.y + m.f,
});

export function createGray(width: number, height: number, fill = 255): Gray {
  return { width, height, data: new Uint8ClampedArray(width * height).fill(fill) };
}

export function fromRgba(rgba: ArrayLike<number>, width: number, height: number): Gray {
  const out = createGray(width, height);
  for (let i = 0, j = 0; i < out.data.length; i++, j += 4) {
    out.data[i] = 0.299 * rgba[j]! + 0.587 * rgba[j + 1]! + 0.114 * rgba[j + 2]!;
  }
  return out;
}

/** Averages whole blocks of pixels; avoids aliasing when shrinking. */
export function shrink(src: Gray, factor: number): Gray {
  if (factor <= 1) return src;
  const width = Math.floor(src.width / factor);
  const height = Math.floor(src.height / factor);
  const out = createGray(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let dy = 0; dy < factor; dy++) {
        const row = (y * factor + dy) * src.width + x * factor;
        for (let dx = 0; dx < factor; dx++) sum += src.data[row + dx]!;
      }
      out.data[y * width + x] = sum / (factor * factor);
    }
  }
  return out;
}

/**
 * Samples `src` through `toSrc` (output pixel -> source pixel). Positions
 * outside the source repeat its nearest edge pixel.
 */
export function warp(src: Gray, toSrc: Affine, width: number, height: number): Gray {
  const factor = Math.max(1, Math.floor(Math.hypot(toSrc.a, toSrc.d) + 0.01));
  const from = shrink(src, factor);
  // Pixel centres: source x maps to (x + 0.5) / factor - 0.5 after shrinking.
  const shift = 0.5 / factor - 0.5;
  const m = {
    a: toSrc.a / factor, b: toSrc.b / factor, c: toSrc.c / factor + shift,
    d: toSrc.d / factor, e: toSrc.e / factor, f: toSrc.f / factor + shift,
  };
  const out = createGray(width, height);
  const maxX = from.width - 1;
  const maxY = from.height - 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sx = Math.min(maxX, Math.max(0, m.a * x + m.b * y + m.c));
      const sy = Math.min(maxY, Math.max(0, m.d * x + m.e * y + m.f));
      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(maxX, x0 + 1);
      const y1 = Math.min(maxY, y0 + 1);
      const fx = sx - x0;
      const fy = sy - y0;
      const top = from.data[y0 * from.width + x0]! * (1 - fx) + from.data[y0 * from.width + x1]! * fx;
      const bottom = from.data[y1 * from.width + x0]! * (1 - fx) + from.data[y1 * from.width + x1]! * fx;
      out.data[y * width + x] = top * (1 - fy) + bottom * fy;
    }
  }
  return out;
}

export function gaussianBlur(src: Gray, sigma: number): Gray {
  if (sigma <= 0) return src;
  const radius = Math.ceil(sigma * 3);
  const kernel = Float32Array.from({ length: radius * 2 + 1 }, (_, i) =>
    Math.exp(-((i - radius) ** 2) / (2 * sigma * sigma)));
  const total = kernel.reduce((a, b) => a + b, 0);
  for (let i = 0; i < kernel.length; i++) kernel[i]! /= total;

  const { width, height } = src;
  const out = createGray(width, height);
  const rows = new Float32Array(width * height);
  const line = new Float32Array(width + 2 * radius);
  for (let y = 0; y < height; y++) {
    const start = y * width;
    for (let x = 0; x < line.length; x++) {
      line[x] = src.data[start + Math.min(width - 1, Math.max(0, x - radius))]!;
    }
    for (let x = 0; x < width; x++) {
      let sum = 0;
      for (let k = 0; k < kernel.length; k++) sum += line[x + k]! * kernel[k]!;
      rows[start + x] = sum;
    }
  }
  // Whole rows at a time: walking down columns would defeat the CPU cache.
  const acc = new Float32Array(width);
  for (let y = 0; y < height; y++) {
    acc.fill(0);
    for (let k = 0; k < kernel.length; k++) {
      const from = Math.min(height - 1, Math.max(0, y + k - radius)) * width;
      const weight = kernel[k]!;
      for (let x = 0; x < width; x++) acc[x]! += rows[from + x]! * weight;
    }
    out.data.set(acc, y * width);
  }
  return out;
}

/** Running maximum along rows, then columns. Removes dark text from paper. */
function dilate(src: Gray, radius: number): Gray {
  const { width, height } = src;
  const pass = (from: Uint8ClampedArray, count: number, length: number, step: number, stride: number) => {
    const to = new Uint8ClampedArray(from.length);
    const queue = new Int32Array(length);
    for (let line = 0; line < count; line++) {
      const base = line * stride;
      let head = 0;
      let tail = 0;
      let next = 0;
      for (let i = 0; i < length; i++) {
        while (next < length && next <= i + radius) {
          const v = from[base + next * step]!;
          while (tail > head && from[base + queue[tail - 1]! * step]! <= v) tail--;
          queue[tail++] = next++;
        }
        while (queue[head]! < i - radius) head++;
        to[base + i * step] = from[base + queue[head]! * step]!;
      }
    }
    return to;
  };
  const rows = pass(src.data, height, width, 1, width);
  return { width, height, data: pass(rows, width, height, width, 1) };
}

/** Divides by the local paper brightness, which removes shadows. */
export function flattenBackground(src: Gray, radius: number): Gray {
  // Paper brightness changes slowly, so a small copy is enough to estimate it.
  const factor = Math.max(1, Math.floor(radius / 6));
  const small = gaussianBlur(shrink(src, factor), 1);
  const r = Math.max(2, Math.round(radius / factor));
  const paper = gaussianBlur(dilate(small, r), r / 2);
  const shift = 0.5 / factor - 0.5;
  const step = 1 / factor;
  const full = factor === 1 ? paper
    : warp(paper, { a: step, b: 0, c: shift, d: 0, e: step, f: shift }, src.width, src.height);
  const out = createGray(src.width, src.height);
  for (let i = 0; i < out.data.length; i++) {
    out.data[i] = (src.data[i]! * 255) / Math.max(1, full.data[i]!);
  }
  return out;
}

/**
 * Evens out rows and columns that are dark along their whole length, such as
 * paper creases. Text never fills most of a row or column of a cell.
 */
export function removeStreaks(src: Gray, percentile: number): Gray {
  const { width, height } = src;
  const out = createGray(width, height);
  const level = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length * percentile)]!;
  for (let y = 0; y < height; y++) {
    const paper = Math.max(1, level([...src.data.subarray(y * width, (y + 1) * width)]));
    for (let x = 0; x < width; x++) out.data[y * width + x] = (src.data[y * width + x]! * 255) / paper;
  }
  for (let x = 0; x < width; x++) {
    const column = Array.from({ length: height }, (_, y) => out.data[y * width + x]!);
    const paper = Math.max(1, level(column));
    for (let y = 0; y < height; y++) out.data[y * width + x] = (out.data[y * width + x]! * 255) / paper;
  }
  return out;
}

/** Stretches contrast: ink becomes black, paper with its grain pure white. */
export function stretchContrast(src: Gray, whitePoint: number): Gray {
  const { dark, light } = otsu(src);
  const range = Math.max(1, (light - dark) * whitePoint);
  const out = createGray(src.width, src.height);
  for (let i = 0; i < out.data.length; i++) out.data[i] = ((src.data[i]! - dark) * 255) / range;
  return out;
}

/** Otsu's threshold plus the mean brightness of both classes. */
export function otsu(src: Gray): { threshold: number; dark: number; light: number } {
  const hist = new Float64Array(256);
  for (const v of src.data) hist[v]!++;
  const total = src.data.length;
  let sumAll = 0;
  for (let i = 0; i < 256; i++) sumAll += i * hist[i]!;
  let best = { threshold: 127, dark: 0, light: 0 };
  let bestScore = -1;
  let count = 0;
  let sum = 0;
  for (let t = 0; t < 255; t++) {
    count += hist[t]!;
    sum += t * hist[t]!;
    if (count === 0 || count === total) continue;
    const dark = sum / count;
    const light = (sumAll - sum) / (total - count);
    const score = count * (total - count) * (light - dark) ** 2;
    if (score > bestScore) {
      bestScore = score;
      best = { threshold: t, dark, light };
    }
  }
  return best;
}

/** Skew of text lines in degrees; positive when lines run downhill. */
export function estimateSkew(src: Gray, range: number, coarse: number, fine: number): number {
  const small = shrink(src, Math.max(1, Math.round(src.width / 600)));
  const xs: number[] = [];
  const ys: number[] = [];
  for (let y = 0; y < small.height; y++) {
    for (let x = 0; x < small.width; x++) {
      if (small.data[y * small.width + x]! < 200) {
        xs.push(x);
        ys.push(y);
      }
    }
  }
  const offset = small.width;
  const score = (deg: number) => {
    const sin = Math.sin((deg * Math.PI) / 180);
    const cos = Math.cos((deg * Math.PI) / 180);
    const bins = new Float64Array(small.height + small.width * 2);
    for (let i = 0; i < xs.length; i++) {
      bins[Math.round(ys[i]! * cos - xs[i]! * sin) + offset]!++;
    }
    let sum = 0;
    for (let i = 1; i < bins.length; i++) sum += (bins[i]! - bins[i - 1]!) ** 2;
    return sum;
  };
  const search = (center: number, reach: number, step: number) => {
    let best = center;
    let bestScore = -1;
    for (let deg = center - reach; deg <= center + reach + 1e-9; deg += step) {
      const s = score(deg);
      if (s > bestScore) {
        bestScore = s;
        best = deg;
      }
    }
    return best;
  };
  return search(search(0, range, coarse), coarse, fine);
}

export function crop(src: Gray, x: number, y: number, width: number, height: number): Gray {
  const out = createGray(width, height);
  for (let row = 0; row < height; row++) {
    const start = (y + row) * src.width + x;
    out.data.set(src.data.subarray(start, start + width), row * width);
  }
  return out;
}

/** Binary PGM: the cheapest format Tesseract's image reader accepts. */
export function encodePgm(src: Gray): Uint8Array {
  const header = new TextEncoder().encode(`P5\n${src.width} ${src.height}\n255\n`);
  const out = new Uint8Array(header.length + src.data.length);
  out.set(header);
  out.set(src.data, header.length);
  return out;
}
