/**
 * Compares results with the ranges printed on the same report and picks the
 * matching explanations. General information only: it never names a diagnosis,
 * and it never judges a value without the lab's own range.
 */
import { PARAMS, type Param } from '../pipeline/params.ts';
import { parseValue } from '../pipeline/validate.ts';

export type Values = Partial<Record<Param, string>>;
export type Ranges = Partial<Record<Param, [low: string, high: string]>>;

export type Level = 'low' | 'ok' | 'high' | 'unknown';

export interface Reading {
  param: Param;
  value: string;
  range: [string, string] | null;
  level: Level;
  /** 0 = lower limit, 1 = upper limit. Null without a range. */
  position: number | null;
  /** Within range, but close to this limit. */
  near: 'low' | 'high' | null;
}

/** minor: usually harmless alone; doctor: discuss it; urgent: do it today. */
export type Tone = 'minor' | 'doctor' | 'urgent';

export type FindingKey =
  | 'anemiaSmall' | 'anemiaLarge' | 'anemia' | 'redHigh' | 'smallCells' | 'largeCells'
  | 'redIndices' | 'redUnclear' | 'nrbc' | 'whiteLow' | 'whiteHigh' | 'plateletsLow' | 'plateletsHigh' | 'plateletIndices'
  | 'plateletsUnclear';

export interface Finding { key: FindingKey; tone: Tone; params: Param[] }

export type GroupKey = 'red' | 'white' | 'platelets';

export interface Group {
  key: GroupKey;
  readings: Reading[];
  findings: Finding[];
  /** ok only if everything in it has a range and lies within it. */
  state: 'ok' | 'unknown' | Tone;
}

export interface Assessment {
  groups: Group[];
  verdict: 'ok' | 'unknown' | Tone;
  within: number;
  outside: number;
  unknown: number;
  /** How many of those within range are close to a limit. */
  near: number;
  /** Two or three of the main blood lines are low at the same time. */
  severalLow: boolean;
}

const GROUPS: Record<GroupKey, Param[]> = {
  red: ['HGB', 'RBC', 'HCT', 'MCV', 'MCH', 'MCHC', 'RDW-CV', 'RDW-SD', 'NRBC#', 'NRBC%'],
  white: ['WBC'],
  platelets: ['PLT', 'PCT', 'MPV', 'PDW', 'P-LCC', 'P-LCR'],
};

/**
 * Cautious limits for "contact a doctor today", as multiples of the printed
 * range, so that they hold in any unit. For common adult ranges they are near
 * HGB 8-9 and 20 g/dl, WBC 2 and 25, PLT 50 and 1000 (10^9/l).
 */
const URGENT: Partial<Record<Param, { below: number; above: number }>> = {
  HGB: { below: 0.65, above: 1.2 },
  WBC: { below: 0.5, above: 2.5 },
  PLT: { below: 0.35, above: 2.2 },
};

/** "Close" is this share of the range's width; an app choice, not a guideline. */
export const NEAR = 0.1;

function nearLimit(position: number, low: number, high: number): Reading['near'] {
  if (high <= low || position < 0 || position > 1) return null;
  const share = NEAR + 1e-9;
  if (position >= 1 - share) return 'high';
  // Where the range starts at zero, nothing can be too low.
  return position <= share && low > 0 ? 'low' : null;
}

export function readingOf(param: Param, value: string, range: [string, string] | null): Reading {
  if (!range) return { param, value, range, level: 'unknown', position: null, near: null };
  const [v, low, high] = [value, ...range].map(parseValue) as [number, number, number];
  const level = v < low ? 'low' : v > high ? 'high' : 'ok';
  // "0" as the whole range: inside is the middle, anything else is outside.
  const position = high > low ? (v - low) / (high - low) : v === low ? 0.5 : v > high ? 2 : -1;
  return { param, value, range, level, position, near: nearLimit(position, low, high) };
}

export function isUrgent({ param, value, range }: Reading): boolean {
  const limits = URGENT[param];
  if (!limits || !range) return false;
  const v = parseValue(value);
  return v < limits.below * parseValue(range[0]) || v > limits.above * parseValue(range[1]);
}

const RANK = { ok: 0, unknown: 1, minor: 2, doctor: 3, urgent: 4 } as const;
const worst = <T extends keyof typeof RANK>(states: T[], start: T): T =>
  states.reduce((a, b) => (RANK[b] > RANK[a] ? b : a), start);

export function assess(values: Values, ranges: Ranges): Assessment {
  const all = PARAMS.filter((p) => values[p] !== undefined)
    .map((p) => readingOf(p, values[p]!, ranges[p] ?? null));
  const level = (param: Param): Level => all.find((r) => r.param === param)?.level ?? 'unknown';
  const urgent = (param: Param) => all.some((r) => r.param === param && isUrgent(r));
  const outside = (key: GroupKey) => GROUPS[key].filter((p) => ['low', 'high'].includes(level(p)));
  const findings: Record<GroupKey, Finding[]> = { red: [], white: [], platelets: [] };

  const nrbc = outside('red').filter((p) => p.startsWith('NRBC'));
  const red = outside('red').filter((p) => !p.startsWith('NRBC'));
  if (red.length > 0) {
    const small = level('MCV') === 'low';
    const large = level('MCV') === 'high';
    const tone: Tone = urgent('HGB') ? 'urgent' : 'doctor';
    if (level('HGB') === 'low') {
      findings.red.push({ key: small ? 'anemiaSmall' : large ? 'anemiaLarge' : 'anemia', tone, params: red });
    } else if (level('HGB') === 'high') {
      findings.red.push({ key: 'redHigh', tone, params: red });
    } else if (level('HGB') === 'unknown' || level('MCV') === 'unknown') {
      // The other explanations say that these two are fine.
      findings.red.push({ key: 'redUnclear', tone: 'doctor', params: red });
    } else if (small || large) {
      findings.red.push({ key: small ? 'smallCells' : 'largeCells', tone: 'doctor', params: red });
    } else {
      findings.red.push({ key: 'redIndices', tone: 'minor', params: red });
    }
  }
  if (nrbc.length > 0) findings.red.push({ key: 'nrbc', tone: 'doctor', params: nrbc });

  if (['low', 'high'].includes(level('WBC'))) {
    findings.white.push({
      key: level('WBC') === 'low' ? 'whiteLow' : 'whiteHigh',
      tone: urgent('WBC') ? 'urgent' : 'doctor',
      params: ['WBC'],
    });
  }

  const platelets = outside('platelets');
  if (['low', 'high'].includes(level('PLT'))) {
    findings.platelets.push({
      key: level('PLT') === 'low' ? 'plateletsLow' : 'plateletsHigh',
      tone: urgent('PLT') ? 'urgent' : 'doctor',
      params: platelets,
    });
  } else if (platelets.length > 0 && level('PLT') === 'unknown') {
    findings.platelets.push({ key: 'plateletsUnclear', tone: 'doctor', params: platelets });
  } else if (platelets.length > 0) {
    findings.platelets.push({ key: 'plateletIndices', tone: 'minor', params: platelets });
  }

  const groups = (Object.keys(GROUPS) as GroupKey[]).map((key): Group => {
    const readings = GROUPS[key].flatMap((p) => all.find((r) => r.param === p) ?? []);
    const start = readings.every((r) => r.level !== 'unknown') ? 'ok' : 'unknown';
    return { key, readings, findings: findings[key], state: worst<Group['state']>(findings[key].map((f) => f.tone), start) };
  }).filter((g) => g.readings.length > 0)
    // Most important first; equal groups keep their usual order.
    .sort((a, b) => RANK[b.state] - RANK[a.state]);

  const count = (levels: Level[]) => all.filter((r) => levels.includes(r.level)).length;
  return {
    groups,
    verdict: worst<Group['state']>(groups.map((g) => g.state), all.length > 0 ? 'ok' : 'unknown'),
    within: count(['ok']),
    outside: count(['low', 'high']),
    unknown: count(['unknown']),
    near: all.filter((r) => r.near).length,
    severalLow: (['HGB', 'WBC', 'PLT'] as Param[]).filter((p) => level(p) === 'low').length >= 2,
  };
}
