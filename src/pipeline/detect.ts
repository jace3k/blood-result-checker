import type { PipelineConfig } from './config.ts';
import { apply, estimateSkew, flattenBackground, warp, type Affine, type Gray } from './image.ts';
import { exactParam, similarity } from './names.ts';
import type { Ocr, Word } from './ocr.ts';
import { PARAMS } from './params.ts';

/** A parameter name found on the page. (x, y) is the middle of its left side. */
export interface NameHit {
  /** Position in PARAMS. */
  index: number;
  x: number;
  y: number;
  height: number;
}

export interface Header { left: number; right: number; y: number }

export interface Detection {
  /** At least `minNames` names share a common left edge. */
  found: boolean;
  names: NameHit[];
  headers: { parametr?: Header; wynik?: Header; jednostki?: Header; reference?: Header };
  words: Word[];
  /** Median text height, px in the detection frame. */
  textHeight: number;
  width: number;
  height: number;
  /** Detection frame pixel -> pixel of the image that was passed in. */
  toImage: Affine;
}

export const median = (values: number[]): number => {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length === 0 ? NaN : s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
};

export const midY = (w: Word): number => (w.y0 + w.y1) / 2;

/** First pass: the whole image, straightened and scaled to `detect.width`. */
export async function detectTable(image: Gray, ocr: Ocr, cfg: PipelineConfig): Promise<Detection> {
  const { detect } = cfg;
  const scale = image.width / detect.width;
  const height = Math.round(image.height / scale);
  const plain: Affine = { a: scale, b: 0, c: 0, d: 0, e: scale, f: 0 };
  const flat = flattenBackground(warp(image, plain, detect.width, height), detect.width * detect.backgroundRadius);
  const skew = estimateSkew(flat, detect.skewRange, detect.skewCoarseStep, detect.skewFineStep);

  const cos = Math.cos((skew * Math.PI) / 180);
  const sin = Math.sin((skew * Math.PI) / 180);
  // Grow the frame so that rotating does not cut the corners off.
  const outWidth = Math.ceil(detect.width * cos + height * Math.abs(sin));
  const outHeight = Math.ceil(detect.width * Math.abs(sin) + height * cos);
  const cx = image.width / 2;
  const cy = image.height / 2;
  const toImage: Affine = {
    a: cos * scale, b: -sin * scale, c: cx - (cos * outWidth - sin * outHeight) * scale / 2,
    d: sin * scale, e: cos * scale, f: cy - (sin * outWidth + cos * outHeight) * scale / 2,
  };
  return detectFrame(image, toImage, outWidth, outHeight, ocr, cfg);
}

/** Second pass: only the table, at a text size Tesseract reads well. */
export async function refineDetection(
  image: Gray, first: Detection, ocr: Ocr, cfg: PipelineConfig,
): Promise<Detection> {
  const th = first.textHeight;
  const xs = first.names.map((n) => n.x);
  const ys = first.names.map((n) => n.y);
  const spacing = rowSpacing(first.names);
  const firstIndex = Math.min(...first.names.map((n) => n.index));
  const lastIndex = Math.max(...first.names.map((n) => n.index));
  const left = Math.max(0, Math.min(...xs) - 3 * th);
  // Ranges are wider than their header's first word, hence the generous margins.
  const { reference, jednostki, wynik } = first.headers;
  const right = Math.min(first.width, reference ? reference.left + 18 * th
    : jednostki ? jednostki.right + 24 * th : wynik ? wynik.right + 38 * th : first.width);
  const top = Math.max(0, Math.min(...ys) - (firstIndex + 4) * spacing);
  const bottom = Math.min(first.height, Math.max(...ys) + (PARAMS.length - lastIndex + 1) * spacing);

  const zoom = Math.min(cfg.refine.textHeight / th, cfg.refine.maxWidth / (right - left));
  const m = first.toImage;
  const origin = apply(m, { x: left, y: top });
  const toImage: Affine = {
    a: m.a / zoom, b: m.b / zoom, c: origin.x,
    d: m.d / zoom, e: m.e / zoom, f: origin.y,
  };
  const width = Math.round((right - left) * zoom);
  const height = Math.round((bottom - top) * zoom);
  const second = await detectFrame(image, toImage, width, height, ocr, cfg);
  const score = (d: Detection) => d.names.length + (d.headers.wynik ? 3 : 0) + (d.headers.parametr ? 1 : 0);
  return score(second) >= score(first) ? second : first;
}

async function detectFrame(
  image: Gray, toImage: Affine, width: number, height: number, ocr: Ocr, cfg: PipelineConfig,
): Promise<Detection> {
  const frame = flattenBackground(warp(image, toImage, width, height), cfg.detect.width * cfg.detect.backgroundRadius);
  const words = await ocr.recognize(frame, { psm: cfg.detect.psm });
  return { ...interpretWords(words, cfg), words, width, height, toImage };
}

/** Finds names and headers among words. Separate from OCR to be testable. */
export function interpretWords(
  words: Word[], cfg: PipelineConfig,
): Pick<Detection, 'found' | 'names' | 'headers' | 'textHeight'> {
  const { detect } = cfg;
  const candidates = [...words, ...joinedWords(words)].filter((w) =>
    PARAMS.some((p) => similarity(w.text, p) >= detect.nameSimilarity));
  const textHeight = median(candidates.map((w) => w.y1 - w.y0));
  const edge = leftEdge(candidates, textHeight, cfg);
  const names = edge ? assignNames(candidates.filter(edge.near), detect.nameSimilarity) : [];
  const headers = edge && names.length > 0 ? findHeaders(words, names, edge.at, cfg) : {};
  return { found: names.length >= detect.minNames, names, headers, textHeight };
}

/** "RDW" + "-CV" or "NRBC" + "#" split by OCR. */
function joinedWords(words: Word[]): Word[] {
  const out: Word[] = [];
  for (const a of words) {
    const h = a.y1 - a.y0;
    for (const b of words) {
      const gap = b.x0 - a.x1;
      if (a !== b && gap > -0.3 * h && gap < 0.9 * h && Math.abs(midY(a) - midY(b)) < 0.5 * h) {
        out.push({
          text: a.text + b.text, confidence: Math.min(a.confidence, b.confidence),
          x0: a.x0, y0: a.y0, x1: b.x1, y1: a.y1,
        });
      }
    }
  }
  return out;
}

/** The straight line x = f(y) that most name candidates start on. */
function leftEdge(words: Word[], textHeight: number, cfg: PipelineConfig) {
  const tolerance = cfg.detect.alignTolerance * textHeight;
  const weight = (w: Word) => (exactParam(w.text) >= 0 ? 1 : 0.3);
  let best: { score: number; at: (y: number) => number } | undefined;
  for (const p of words) {
    for (const q of words) {
      const dy = midY(q) - midY(p);
      if (dy < textHeight) continue;
      const slant = (q.x0 - p.x0) / dy;
      if (Math.abs(slant) > cfg.detect.maxEdgeSlant) continue;
      const at = (y: number) => p.x0 + slant * (y - midY(p));
      let score = 0;
      for (const w of words) {
        const off = Math.abs(w.x0 - at(midY(w))) / tolerance;
        if (off < 1) score += weight(w) * (1 - off * off);
      }
      if (!best || score > best.score) best = { score, at };
    }
  }
  if (!best) return undefined;
  const { at } = best;
  return { at, near: (w: Word) => Math.abs(w.x0 - at(midY(w))) < tolerance };
}

/** Median distance between consecutive rows. */
export function rowSpacing(names: NameHit[]): number {
  const gaps: number[] = [];
  for (let i = 1; i < names.length; i++) {
    const [a, b] = [names[i - 1]!, names[i]!];
    gaps.push((b.y - a.y) / (b.index - a.index));
  }
  return median(gaps);
}

/**
 * Exactly read names become anchors, provided they follow the printed order.
 * A misread name is accepted only if it resembles the name that the anchors
 * predict for its line, so "MCV" can never be taken for "MCH" by guessing.
 */
function assignNames(words: Word[], minSimilarity: number): NameHit[] {
  const hit = (w: Word, index: number): NameHit =>
    ({ index, x: w.x0, y: midY(w), height: w.y1 - w.y0 });
  const exact = words
    .map((w) => hit(w, exactParam(w.text)))
    .filter((n) => n.index >= 0)
    .sort((a, b) => a.y - b.y);

  // Longest run in which both position and order increase.
  const length = exact.map(() => 1);
  const from = exact.map(() => -1);
  for (let i = 0; i < exact.length; i++) {
    for (let j = 0; j < i; j++) {
      const inOrder = exact[j]!.index < exact[i]!.index && exact[i]!.y - exact[j]!.y > 0.5 * exact[i]!.height;
      if (inOrder && length[j]! + 1 > length[i]!) {
        length[i] = length[j]! + 1;
        from[i] = j;
      }
    }
  }
  const anchors: NameHit[] = [];
  for (let i = length.indexOf(Math.max(...length)); i >= 0; i = from[i]!) anchors.unshift(exact[i]!);
  if (anchors.length < 2) return anchors;

  const names = new Map(anchors.map((n) => [n.index, n]));
  for (let index = 0; index < PARAMS.length; index++) {
    if (names.has(index)) continue;
    const y = predictRowY(anchors, index);
    if (y === undefined) continue;
    const reach = 0.35 * rowSpacing(anchors);
    const best = words
      .map((w) => ({ w, sim: similarity(w.text, PARAMS[index]!), off: Math.abs(midY(w) - y) }))
      .filter((c) => c.off < reach && c.sim >= minSimilarity && exactParam(c.w.text) < 0)
      .sort((a, b) => b.sim - a.sim)[0];
    if (best) names.set(index, hit(best.w, index));
  }
  return [...names.values()].sort((a, b) => a.index - b.index);
}

/**
 * Where row `index` should be, judging by known rows. Undefined when the gap
 * between the known rows does not fit the number of rows expected in it: then
 * the report omits or adds rows, and any position would be a guess.
 */
export function predictRowY(known: NameHit[], index: number): number | undefined {
  const before = known.filter((n) => n.index < index).at(-1);
  const after = known.find((n) => n.index > index);
  const spacing = localSpacing(known, index);
  if (before && after) {
    const steps = after.index - before.index;
    if (Math.abs((after.y - before.y) / spacing - steps) > 0.5) return undefined;
    return before.y + ((after.y - before.y) * (index - before.index)) / steps;
  }
  const edge = before ?? after;
  return edge ? edge.y + (index - edge.index) * spacing : undefined;
}

/** Row spacing near `index`; perspective makes it vary along the page. */
export function localSpacing(known: NameHit[], index: number): number {
  const gaps: { gap: number; distance: number }[] = [];
  for (let i = 1; i < known.length; i++) {
    const [a, b] = [known[i - 1]!, known[i]!];
    if (b.index - a.index === 1) {
      gaps.push({ gap: b.y - a.y, distance: Math.abs((a.index + b.index) / 2 - index) });
    }
  }
  if (gaps.length === 0) return rowSpacing(known);
  gaps.sort((a, b) => a.distance - b.distance);
  return median(gaps.slice(0, 3).map((g) => g.gap));
}

function findHeaders(
  words: Word[], names: NameHit[], edgeAt: (y: number) => number, cfg: PipelineConfig,
): Detection['headers'] {
  const first = names[0]!;
  const spacing = rowSpacing(names);
  const firstRowY = first.y - first.index * spacing;
  const find = (title: string): Header | undefined => words
    .map((w) => ({ w, sim: similarity(w.text, title) }))
    .filter(({ w, sim }) => sim >= cfg.detect.headerSimilarity
      && midY(w) < firstRowY && midY(w) > firstRowY - 5 * spacing
      && w.x0 > edgeAt(midY(w)) - 3 * first.height)
    .sort((a, b) => b.sim - a.sim)
    .map(({ w }) => ({ left: w.x0, right: w.x1, y: midY(w) }))[0];
  return { parametr: find('PARAMETR'), wynik: find('WYNIK'), jednostki: find('JEDNOSTKI'), reference: find('WARTOSCI') };
}
