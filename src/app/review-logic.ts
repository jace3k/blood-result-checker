import type { PipelineConfig } from '../pipeline/config.ts';
import type { CellResult, Issue } from '../pipeline/extract.ts';
import type { Param } from '../pipeline/params.ts';
import type { Ranges } from '../insights/assess.ts';
import { checkFormulas, isValidFormat, parseValue } from '../pipeline/validate.ts';

export type Inputs = Partial<Record<Param, string>>;

/** People may type a point; the report uses a comma. */
export const cleanInput = (text: string): string => text.trim().replace('.', ',');

/** An empty field is allowed: the value is then left out. */
export const isAcceptable = (text: string): boolean => {
  const value = cleanInput(text);
  return value === '' || isValidFormat(value);
};

/** What the user should look at, given what the fields contain now. */
export function reviewIssues(
  cells: CellResult[], inputs: Inputs, cfg: PipelineConfig['validate'],
): Map<Param, Issue[]> {
  const values = Object.fromEntries(cells.map((c) => {
    const value = cleanInput(inputs[c.param] ?? '');
    return [c.param, value !== '' && isValidFormat(value) ? value : null];
  }));
  const failed = checkFormulas(values, cfg.relativeTolerance).filter((c) => !c.ok);
  return new Map(cells.map((cell) => {
    const input = cleanInput(inputs[cell.param] ?? '');
    // Doubts about the reading no longer apply once the user typed a value.
    const untouched = input === (cell.value ?? '');
    const issues: Issue[] = untouched ? cell.issues.filter((i) => i !== 'formula-mismatch') : [];
    if (failed.some((c) => c.target === cell.param || c.inputs.includes(cell.param))) issues.push('formula-mismatch');
    return [cell.param, issues];
  }));
}

/** Only the filled-in values, in printed order. */
export function confirmedValues(cells: CellResult[], inputs: Inputs): Inputs {
  return Object.fromEntries(cells
    .map((c) => [c.param, cleanInput(inputs[c.param] ?? '')] as const)
    .filter(([, value]) => value !== ''));
}

export type RangeInput = [low: string, high: string];
export type RangeState = 'ok' | 'doubtful' | 'missing' | 'invalid';

export function rangeState(cell: CellResult, input: RangeInput): RangeState {
  const [low, high] = input.map(cleanInput) as RangeInput;
  if (low === '' && high === '') return 'missing';
  if (!isValidFormat(low) || !isValidFormat(high)) return 'invalid';
  const [from, to] = [parseValue(low), parseValue(high)];
  // Equal limits make sense only for "0": none expected.
  if (from > to || (from === to && to !== 0)) return 'invalid';
  const untouched = low === cell.range.low && high === cell.range.high;
  return untouched && cell.range.doubtful ? 'doubtful' : 'ok';
}

/** Ranges of the values that are saved. */
export function confirmedRanges(values: Inputs, ranges: Partial<Record<Param, RangeInput>>): Ranges {
  return Object.fromEntries((Object.keys(values) as Param[])
    .map((p) => [p, (ranges[p] ?? ['', '']).map(cleanInput) as RangeInput] as const)
    .filter(([, [low]]) => low !== ''));
}

/** Local calendar date as YYYY-MM-DD. */
export function isoDate(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
