import { describe, expect, it } from 'vitest';
import { assess, readingOf, type Ranges, type Values } from '../src/insights/assess.ts';
import { details } from '../src/insights/details.ts';
import { insightTexts } from '../src/insights/texts.ts';
import { PARAMS, type Param } from '../src/pipeline/params.ts';
import { isTypicalRange, parseRange } from '../src/pipeline/range.ts';

const ranges: Ranges = {
  WBC: ['4,0', '10,0'], RBC: ['4,2', '5,8'], HGB: ['13,0', '17,0'], HCT: ['38', '50'], MCV: ['80', '98'],
  MCH: ['27', '33'], MCHC: ['32', '36'], 'RDW-CV': ['11,5', '14,5'], 'RDW-SD': ['37', '50'], 'NRBC#': ['0', '0'],
  'NRBC%': ['0', '0'], PLT: ['150', '400'], PCT: ['0,15', '0,36'], MPV: ['8', '12'], PDW: ['9', '17'],
  'P-LCC': ['30', '90'], 'P-LCR': ['13', '43'],
};
const healthy: Values = {
  WBC: '6,2', RBC: '4,9', HGB: '15,0', HCT: '44', MCV: '90', MCH: '30', MCHC: '34', 'RDW-CV': '13', 'RDW-SD': '42',
  'NRBC#': '0,00', 'NRBC%': '0,0', PLT: '250', PCT: '0,25', MPV: '10', PDW: '12', 'P-LCC': '60', 'P-LCR': '25',
};
const keys = (values: Values) => assess({ ...healthy, ...values }, ranges).groups.flatMap((g) => g.findings.map((f) => `${f.key}:${f.tone}`));

describe('readingOf', () => {
  it('counts the limits themselves as within the range', () => {
    expect(readingOf('WBC', '4,0', ['4,0', '10,0']).level).toBe('ok');
    expect(readingOf('WBC', '10,0', ['4,0', '10,0']).level).toBe('ok');
    expect(readingOf('WBC', '10,1', ['4,0', '10,0']).level).toBe('high');
  });
  it('handles a range of just 0', () => {
    expect(readingOf('NRBC#', '0,00', ['0', '0'])).toMatchObject({ level: 'ok', position: 0.5 });
    expect(readingOf('NRBC#', '0,02', ['0', '0']).level).toBe('high');
  });
  it('never judges without a range', () => {
    expect(readingOf('HGB', '3,0', null).level).toBe('unknown');
  });
});

describe('close to a limit', () => {
  it.each<[string, [string, string], 'low' | 'high' | null]>([
    ['13,0', ['13,0', '17,0'], 'low'], ['13,4', ['13,0', '17,0'], 'low'], ['13,5', ['13,0', '17,0'], null],
    ['16,5', ['13,0', '17,0'], null], ['16,6', ['13,0', '17,0'], 'high'], ['17,0', ['13,0', '17,0'], 'high'],
    ['12,9', ['13,0', '17,0'], null], ['17,1', ['13,0', '17,0'], null],
    ['0,00', ['0', '0'], null], ['0,00', ['0', '0,02'], null], ['0,02', ['0', '0,02'], 'high'],
  ])('%s in %j: %s', (value, range, near) => expect(readingOf('HGB', value, range).near).toBe(near));
  it('is counted but still fine', () => {
    expect(assess({ ...healthy, HGB: '13,2', PLT: '390' }, ranges)).toMatchObject({ verdict: 'ok', within: 17, near: 2 });
    expect(assess(healthy, {}).near).toBe(0);
  });
  it('has a text for each side of every value, in both languages', () => {
    for (const p of PARAMS) for (const language of ['en', 'pl'] as const) {
      const { about, low, high } = details[language][p];
      expect(low === null).toBe(p.startsWith('NRBC'));
      expect(about && high.beyond && high.near).toBeTruthy();
      if (low) expect(low.beyond).not.toBe(high.beyond);
    }
  });
});

describe('assess', () => {
  it('is fine when everything is within range', () => {
    expect(assess(healthy, ranges)).toMatchObject({ verdict: 'ok', within: 17, outside: 0, unknown: 0, severalLow: false });
  });
  it('does not call a result fine if a range is missing', () => {
    const { MPV: _, ...some } = ranges;
    expect(assess(healthy, some)).toMatchObject({ verdict: 'unknown', within: 16, unknown: 1 });
    expect(assess(healthy, {}).verdict).toBe('unknown');
    expect(assess({}, {}).verdict).toBe('unknown');
  });
  it.each<[string, Values, string[]]>([
    ['iron pattern', { HGB: '11,5', MCV: '74', MCH: '24' }, ['anemiaSmall:doctor']],
    ['B12 pattern', { HGB: '11,5', MCV: '108' }, ['anemiaLarge:doctor']],
    ['anaemia, usual size', { HGB: '12,0' }, ['anemia:doctor']],
    ['small cells only', { MCV: '76' }, ['smallCells:doctor']],
    ['one detail', { 'RDW-CV': '15,0' }, ['redIndices:minor']],
    ['thick blood', { HGB: '18,0', HCT: '53' }, ['redHigh:doctor']],
    ['platelet detail', { MPV: '12,6' }, ['plateletIndices:minor']],
    ['white cells', { WBC: '12' }, ['whiteHigh:doctor']],
    ['immature cells', { 'NRBC#': '0,05' }, ['nrbc:doctor']],
  ])('recognises: %s', (_, values, expected) => expect(keys(values)).toEqual(expected));
  it('does not call haemoglobin, cell size or the count fine when they were not assessed', () => {
    const keysWithout = (missing: Param, values: Values) => {
      const { [missing]: _, ...some } = ranges;
      return assess({ ...healthy, ...values }, some).groups.flatMap((g) => g.findings.map((f) => f.key));
    };
    expect(keysWithout('HGB', { MCV: '74' })).toEqual(['redUnclear']);
    expect(keysWithout('HGB', { HCT: '33' })).toEqual(['redUnclear']);
    expect(keysWithout('MCV', { 'RDW-CV': '15,0' })).toEqual(['redUnclear']);
    expect(keysWithout('PLT', { MPV: '12,6' })).toEqual(['plateletsUnclear']);
  });
  it.each<[Values]>([[{ HGB: '7,9' }], [{ HGB: '21' }], [{ WBC: '1,5' }], [{ WBC: '30' }], [{ PLT: '40' }], [{ PLT: '1100' }]])(
    'asks for a doctor today: %o', (values) => {
      const result = assess({ ...healthy, ...values }, ranges);
      expect(result.verdict).toBe('urgent');
      expect(result.groups[0]!.state).toBe('urgent');
    });
  it('works the same in other units', () => {
    const result = assess({ HGB: '79' }, { HGB: ['130', '170'] });
    expect(result.verdict).toBe('urgent');
  });
  it('notices several low counts at once', () => {
    expect(assess({ ...healthy, HGB: '12', PLT: '130' }, ranges).severalLow).toBe(true);
  });
  it('explains every value outside its range, whatever the combination', () => {
    const extremes: Record<'low' | 'high', (p: Param) => string> = {
      low: () => '0,001', high: (p) => (p.startsWith('NRBC') ? '1' : '9999'),
    };
    for (const a of PARAMS) for (const b of PARAMS) for (const x of ['low', 'high'] as const) for (const y of ['low', 'high'] as const) {
      const result = assess({ ...healthy, [a]: extremes[x](a), [b]: extremes[y](b) }, ranges);
      const explained = result.groups.flatMap((g) => g.findings.flatMap((f) => f.params));
      const out = result.groups.flatMap((g) => g.readings.filter((r) => r.level !== 'ok').map((r) => r.param));
      expect([...explained].sort()).toEqual(out.sort());
      expect(result.verdict === 'ok').toBe(out.length === 0);
    }
  });
});

describe('texts', () => {
  it('match in both languages and warn where it matters', () => {
    const { en, pl } = insightTexts;
    for (const key of Object.keys(en.findings) as (keyof typeof en.findings)[]) {
      expect(pl.findings[key].todo).toHaveLength(en.findings[key].todo.length);
      expect(!!pl.findings[key].alarm).toBe(!!en.findings[key].alarm);
    }
    for (const key of ['anemiaSmall', 'anemiaLarge', 'anemia', 'redHigh', 'whiteLow', 'whiteHigh', 'plateletsLow', 'plateletsHigh'] as const) {
      expect(pl.findings[key].alarm).toBeTruthy();
    }
  });
});

describe('ranges', () => {
  it('parses what labs print', () => {
    expect(parseRange('4,0-10,0')).toEqual(['4,0', '10,0']);
    expect(parseRange('7-12,0')).toEqual(['7', '12,0']);
    expect(parseRange('0')).toEqual(['0', '0']);
  });
  it.each(['', '-', '4,0', '10,0-4,0', '4,0-', '4-5-6', '4052'])('rejects "%s"', (text) => expect(parseRange(text)).toBeNull());
  it('notices a lost comma', () => {
    expect(isTypicalRange('HGB', ['13,5', '18,0'], 1.6)).toBe(true);
    expect(isTypicalRange('HGB', ['135', '180'], 1.6)).toBe(false);
  });
});
