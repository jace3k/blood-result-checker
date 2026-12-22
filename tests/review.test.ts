import { describe, expect, it } from 'vitest';
import {
  cleanInput, confirmedRanges, confirmedValues, isAcceptable, isoDate, rangeState, reviewIssues,
} from '../src/app/review-logic.ts';
import type { CellResult, Issue } from '../src/pipeline/extract.ts';
import type { Param } from '../src/pipeline/params.ts';

const cell = (param: Param, value: string | null, issues: Issue[] = []): CellResult =>
  ({ param, value, rawText: value ?? '', confidence: 90, issues, image: null, range: { low: null, high: null, doubtful: true, image: null } });
const cells = [
  cell('RBC', '4,85'), cell('HGB', '141', ['character-missing', 'formula-mismatch']),
  cell('HCT', '42,3'), cell('MCH', '29,1', ['formula-mismatch']), cell('PLT', null, ['empty']),
];
const typed = { RBC: '4,85', HGB: '141', HCT: '42,3', MCH: '29,1', PLT: '' };
const issues = (inputs: object) => Object.fromEntries(reviewIssues(cells, inputs, { relativeTolerance: 0.005 }));

describe('review', () => {
  it('starts with the issues found while reading', () => {
    expect(issues(typed)).toMatchObject({ HGB: ['character-missing', 'formula-mismatch'], PLT: ['empty'], HCT: [] });
  });
  it('drops them when the user corrects the value', () => {
    expect(issues({ ...typed, HGB: '14.1', PLT: '251' })).toEqual({ RBC: [], HGB: [], HCT: [], MCH: [], PLT: [] });
  });
  it('flags a mistake made while typing', () => {
    expect(issues({ ...typed, HGB: '14,1', RBC: '48,5' }).RBC).toEqual(['formula-mismatch']);
  });
  it('accepts numbers and empty fields only', () => {
    expect(['', ' 4.85 ', '251', '0,00'].every(isAcceptable)).toBe(true);
    expect(['4,', 'abc', '<0,01', '1,2,3', '1.2.3'].some(isAcceptable)).toBe(false);
    expect(cleanInput(' 4.85 ')).toBe('4,85');
  });
  it('saves only filled-in values', () => {
    expect(confirmedValues(cells, { ...typed, HGB: '14.1' })).toEqual({ RBC: '4,85', HGB: '14,1', HCT: '42,3', MCH: '29,1' });
  });
  it('checks ranges and clears the doubt once corrected', () => {
    const read = { ...cell('HCT', '42,3'), range: { low: '35,6', high: '52,0', doubtful: true, image: null } };
    expect(rangeState(read, ['35,6', '52,0'])).toBe('doubtful');
    expect(rangeState(read, ['35.0', '52.0'])).toBe('ok');
    expect(rangeState(read, ['', ''])).toBe('missing');
    expect(rangeState(read, ['0', '0'])).toBe('ok');
    for (const wrong of [['35', ''], ['52', '35'], ['40', '40'], ['a', '52']] as [string, string][]) {
      expect(rangeState(read, wrong)).toBe('invalid');
    }
  });
  it('saves ranges only for saved values', () => {
    expect(confirmedRanges({ HCT: '42,3', MCH: '29,1' }, { HCT: ['35.0', '52'], MCH: ['', ''], PLT: ['150', '400'] }))
      .toEqual({ HCT: ['35,0', '52'] });
  });
  it('uses the local calendar date', () => {
    expect(isoDate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  });
});
