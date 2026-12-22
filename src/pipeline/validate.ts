import type { Param } from './params.ts';

type Values = Partial<Record<Param, string | null>>;

export interface FormulaCheck {
  target: Param;
  inputs: [Param, Param];
  expected: number;
  tolerance: number;
  ok: boolean;
}

const FORMULAS: { target: Param; inputs: [Param, Param]; factor: number }[] = [
  { target: 'MCV', inputs: ['HCT', 'RBC'], factor: 10 },
  { target: 'MCH', inputs: ['HGB', 'RBC'], factor: 10 },
  { target: 'MCHC', inputs: ['HGB', 'HCT'], factor: 100 },
];

const VALUE = /^(0|[1-9]\d{0,3})(,\d{1,3})?$/;

export const isValidFormat = (text: string): boolean => VALUE.test(text);

export const parseValue = (text: string): number => Number(text.replace(',', '.'));

/** Half of the last printed digit: the largest rounding error possible. */
const halfUnit = (text: string): number => 0.5 * 10 ** -(text.split(',')[1]?.length ?? 0);

/**
 * Compares printed indices with the ones their formulas give. Formulas with a
 * missing value are skipped. Nothing is ever corrected here.
 */
export function checkFormulas(values: Values, relativeTolerance: number): FormulaCheck[] {
  const checks: FormulaCheck[] = [];
  for (const { target, inputs, factor } of FORMULAS) {
    const [t, n, d] = [values[target], values[inputs[0]], values[inputs[1]]];
    if (!t || !n || !d) continue;
    const num = parseValue(n);
    const den = parseValue(d);
    if (den - halfUnit(d) <= 0) {
      checks.push({ target, inputs, expected: NaN, tolerance: 0, ok: false });
      continue;
    }
    const expected = (num / den) * factor;
    const highest = ((num + halfUnit(n)) / (den - halfUnit(d))) * factor;
    const tolerance = highest - expected + halfUnit(t) + expected * relativeTolerance;
    checks.push({
      target, inputs, expected, tolerance,
      ok: Math.abs(parseValue(t) - expected) <= tolerance,
    });
  }
  return checks;
}
