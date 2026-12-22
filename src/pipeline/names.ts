import { PARAMS } from './params.ts';

/** Characters OCR mixes up in capital-letter names; cheap to swap. */
const CONFUSABLE = ['0OQD', '1IL|', '5S', '8B', 'CG(', '#H4', '%X9', 'VY', 'WN', '-_.'];

function substitutionCost(a: string, b: string): number {
  if (a === b) return 0;
  return CONFUSABLE.some((set) => set.includes(a) && set.includes(b)) ? 0.4 : 1;
}

/** 1 = identical, 0 = nothing in common. */
export function similarity(text: string, target: string): number {
  const a = normalize(text);
  const b = normalize(target);
  if (!a || !b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row.push(Math.min(
        prev[j]! + 1,
        row[j - 1]! + 1,
        prev[j - 1]! + substitutionCost(a[i - 1]!, b[j - 1]!),
      ));
    }
    prev = row;
  }
  return Math.max(0, 1 - prev[b.length]! / Math.max(a.length, b.length));
}

export function normalize(text: string): string {
  return text
    .toUpperCase()
    .replace(/[—–−~]/g, '-')
    .replace(/[^A-Z0-9#%\-|(]/g, '')
    .replace(/^-+|-+$/g, '');
}

/** Index in PARAMS of an exactly read name, or -1. */
export function exactParam(text: string): number {
  return PARAMS.findIndex((p) => p === normalize(text));
}
