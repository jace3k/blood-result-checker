import type { Param } from './params.ts';
import { isValidFormat, parseValue } from './validate.ts';

/** "4,0-10,0" as its two limits; a lone "0" means that none are expected. */
export function parseRange(text: string): [low: string, high: string] | null {
  if (text === '0' || /^0,0+$/.test(text)) return [text, text];
  const parts = text.split('-');
  const [low, high] = parts;
  if (parts.length !== 2 || !isValidFormat(low!) || !isValidFormat(high!)) return null;
  return parseValue(low!) < parseValue(high!) ? [low!, high!] : null;
}

/**
 * Rough adult limits. Used only to notice misread ranges, such as a lost
 * comma. Results are always judged by the ranges printed on the report.
 */
const TYPICAL: Partial<Record<Param, [number, number]>> = {
  WBC: [4, 10], RBC: [4.2, 5.8], HGB: [12.5, 17], HCT: [37, 50], MCV: [80, 98], MCH: [27, 33],
  MCHC: [32, 36], 'RDW-CV': [11.5, 14.5], 'RDW-SD': [37, 50], PLT: [150, 420], PCT: [0.15, 0.36],
  MPV: [8, 12.5], PDW: [9.5, 17], 'P-LCC': [30, 90], 'P-LCR': [13, 44],
};

export function isTypicalRange(param: Param, range: [string, string], maxRatio: number): boolean {
  const typical = TYPICAL[param];
  if (!typical) return true;
  return range.every((limit, i) => {
    const ratio = parseValue(limit) / typical[i]!;
    return ratio > 1 / maxRatio && ratio < maxRatio;
  });
}
