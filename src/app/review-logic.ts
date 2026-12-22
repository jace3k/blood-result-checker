import type { PipelineConfig } from '../pipeline/config.ts';
import type { CellResult, Issue } from '../pipeline/extract.ts';
import type { Param } from '../pipeline/params.ts';
import { checkFormulas, isValidFormat } from '../pipeline/validate.ts';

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

/** Local calendar date as YYYY-MM-DD. */
export function isoDate(date: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}
