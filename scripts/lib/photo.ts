/** Turns a flat page into something resembling a phone photo. */
import { createGray, gaussianBlur, type Gray, type Point } from '../../src/pipeline/image.ts';
import { between, type Rng } from './report.ts';

export const VARIANTS = [
  'clean', 'tilt', 'perspective', 'blur', 'noise', 'shadow', 'fold', 'combined',
] as const;
export type Variant = (typeof VARIANTS)[number];

const PHOTO = { width: 2250, height: 3000 };

export function takePhoto(page: Gray, variant: Variant, rng: Rng): { image: Gray; quality: number } {
  const all = variant === 'combined';
  const has = (v: Variant) => all || variant === v;
  const strength = all ? 0.6 : 1;
  const sign = () => (rng() < 0.5 ? -1 : 1);

  const angle = has('tilt') ? sign() * between(rng, 4, 12) * strength : between(rng, -0.7, 0.7);
  const jitter = has('perspective') ? 260 * strength : 0;
  const toPage = pageMapping(page, angle, jitter, rng);
  const fold = has('fold') ? makeFold(page, strength, rng) : undefined;
  const light = has('shadow') ? makeShadow(strength, rng) : () => 1;

  const { width, height } = PHOTO;
  let image = createGray(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let p = toPage({ x, y });
      let shade = light(x, y);
      if (fold) {
        shade *= fold.shade(p);
        p = fold.move(p);
      }
      image.data[y * width + x] = sample(page, p) * shade;
    }
  }
  image = gaussianBlur(image, has('blur') ? between(rng, 1.8, 2.8) * strength : 0.6);
  if (has('noise')) {
    const sigma = between(rng, 16, 26) * strength;
    for (let i = 0; i < image.data.length; i++) image.data[i]! += gaussian(rng) * sigma;
  }
  return { image, quality: has('noise') ? 60 : 80 };
}

const DESK = 95;

function sample(page: Gray, p: Point): number {
  const x0 = Math.floor(p.x);
  const y0 = Math.floor(p.y);
  if (x0 < 0 || y0 < 0 || x0 >= page.width - 1 || y0 >= page.height - 1) return DESK;
  const fx = p.x - x0;
  const fy = p.y - y0;
  const i = y0 * page.width + x0;
  const d = page.data;
  return (d[i]! * (1 - fx) + d[i + 1]! * fx) * (1 - fy)
    + (d[i + page.width]! * (1 - fx) + d[i + page.width + 1]! * fx) * fy;
}

function gaussian(rng: Rng): number {
  return Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
}

/** Photo -> page mapping for a tilted sheet seen from an angle. */
function pageMapping(page: Gray, angleDeg: number, jitter: number, rng: Rng): (p: Point) => Point {
  const angle = (angleDeg * Math.PI) / 180;
  const w = page.width;
  const h = page.height;
  // Fit the rotated sheet into the photo with a little desk around it.
  const fit = 0.97 / Math.max(
    (w * Math.cos(angle) + h * Math.abs(Math.sin(angle))) / PHOTO.width,
    (w * Math.abs(Math.sin(angle)) + h * Math.cos(angle)) / PHOTO.height,
  );
  const corners = [[0, 0], [w, 0], [w, h], [0, h]].map(([x, y]) => {
    const dx = (x! - w / 2) * fit;
    const dy = (y! - h / 2) * fit;
    return {
      x: PHOTO.width / 2 + dx * Math.cos(angle) - dy * Math.sin(angle),
      y: PHOTO.height / 2 + dx * Math.sin(angle) + dy * Math.cos(angle),
    };
  });
  // Pull corners inwards only, so the sheet stays in the photo.
  const quad = corners.map((c) => ({
    x: c.x + Math.sign(PHOTO.width / 2 - c.x) * rng() * jitter,
    y: c.y + Math.sign(PHOTO.height / 2 - c.y) * rng() * jitter,
  }));
  const m = homography(quad, [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }]);
  return ({ x, y }) => {
    const d = m[6]! * x + m[7]! * y + 1;
    return { x: (m[0]! * x + m[1]! * y + m[2]!) / d, y: (m[3]! * x + m[4]! * y + m[5]!) / d };
  };
}

/** Solves the 8 coefficients that map four points onto four others. */
function homography(from: Point[], to: Point[]): number[] {
  const rows: number[][] = [];
  from.forEach((p, i) => {
    const q = to[i]!;
    rows.push([p.x, p.y, 1, 0, 0, 0, -p.x * q.x, -p.y * q.x, q.x]);
    rows.push([0, 0, 0, p.x, p.y, 1, -p.x * q.y, -p.y * q.y, q.y]);
  });
  for (let c = 0; c < 8; c++) {
    let pivot = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(rows[r]![c]!) > Math.abs(rows[pivot]![c]!)) pivot = r;
    [rows[c], rows[pivot]] = [rows[pivot]!, rows[c]!];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const k = rows[r]![c]! / rows[c]![c]!;
      for (let j = c; j < 9; j++) rows[r]![j]! -= k * rows[c]![j]!;
    }
  }
  return rows.map((r, i) => r[8]! / r[i]!);
}

/**
 * A sheet folded in thirds and once lengthwise: every panel leans a little
 * differently, so lines bend at the creases and row spacing changes.
 */
function makeFold(page: Gray, strength: number, rng: Rng) {
  const lean = (max: number) => between(rng, -max, max) * strength;
  const creaseX = page.width * between(rng, 0.25, 0.5);
  const creases = [page.height / 3, page.height * 0.5];
  const stretch = [lean(0.07), lean(0.07), lean(0.07)];
  const shear = [lean(0.05), lean(0.05), lean(0.05)];
  const bend = lean(0.045);
  const tone = [0, 0, 0].map(() => 1 - rng() * 0.25 * strength);
  const toneRight = 1 - rng() * 0.15 * strength;
  const panel = (y: number) => (y < creases[0]! ? 0 : y < creases[1]! ? 1 : 2);
  // Integrates a per-panel slope, so the sheet stays in one piece.
  const along = (slopes: number[], y: number) => {
    const [a, b] = creases as [number, number];
    const from = (start: number, slope: number) => slope * (y - start);
    if (y < a) return from(a, slopes[0]!);
    if (y < b) return from(a, slopes[1]!);
    return (b - a) * slopes[1]! + from(b, slopes[2]!);
  };
  return {
    move: (p: Point): Point => ({
      x: p.x + along(shear, p.y),
      y: p.y + along(stretch, p.y) + (p.x > creaseX ? (p.x - creaseX) * bend : 0),
    }),
    shade: (p: Point): number => {
      const distance = Math.min(...creases.map((c) => Math.abs(p.y - c)), Math.abs(p.x - creaseX));
      const line = 1 - 0.35 * strength * Math.exp(-((distance / 5) ** 2));
      return tone[panel(p.y)]! * (p.x > creaseX ? toneRight : 1) * line;
    },
  };
}

/** Uneven room light plus the soft shadow of a hand or phone. */
function makeShadow(strength: number, rng: Rng) {
  const direction = between(rng, 0, Math.PI * 2);
  const [dx, dy] = [Math.cos(direction), Math.sin(direction)];
  const falloff = between(rng, 0.15, 0.4) * strength;
  const depth = between(rng, 0.35, 0.6) * strength;
  const edge = between(rng, -0.2, 0.2);
  const softness = between(rng, 0.01, 0.06);
  const slant = between(rng, -0.6, 0.6);
  return (px: number, py: number) => {
    const x = px / PHOTO.width - 0.5;
    const y = py / PHOTO.height - 0.5;
    const shadow = 1 / (1 + Math.exp((x - slant * y - edge) / softness));
    return (1 - falloff * (x * dx + y * dy + 0.5)) * (1 - depth * shadow);
  };
}
