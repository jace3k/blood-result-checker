import { describe, expect, it } from 'vitest';
import { checkFormulas, isValidFormat } from '../src/pipeline/validate.ts';

const good = { RBC: '4,85', HGB: '14,1', HCT: '42,3', MCV: '87,2', MCH: '29,1', MCHC: '33,3' };
const failing = (values: object) => checkFormulas(values, 0.005).filter((c) => !c.ok).map((c) => c.target);

describe('isValidFormat', () => {
  it.each(['0', '0,00', '4,85', '251', '10,3', '1024'])('accepts %s', (t) => expect(isValidFormat(t)).toBe(true));
  it.each(['', ',5', '5,', '04,8', '4,8,5', '4.85', '25116', '1,2345'])('rejects "%s"', (t) => expect(isValidFormat(t)).toBe(false));
});

describe('checkFormulas', () => {
  it('accepts consistent values', () => {
    expect(checkFormulas(good, 0.005)).toHaveLength(3);
    expect(failing(good)).toEqual([]);
  });
  it('catches a lost decimal comma', () => {
    expect(failing({ ...good, HGB: '141' })).toEqual(['MCH', 'MCHC']);
  });
  it('catches a misread digit', () => {
    expect(failing({ ...good, MCV: '81,2' })).toEqual(['MCV']);
  });
  it('allows for coarse rounding of the inputs', () => {
    // 10 / 3,0 could be anything from 9,5 / 3,05 to 10,5 / 2,95.
    expect(failing({ HGB: '10', RBC: '3,0', MCH: '35,0' })).toEqual([]);
  });
  it('skips formulas with unread values', () => {
    expect(checkFormulas({ ...good, HCT: null }, 0.005).map((c) => c.target)).toEqual(['MCH']);
  });
  it('reports a zero divisor as a mismatch', () => {
    expect(failing({ ...good, RBC: '0' })).toEqual(['MCV', 'MCH']);
  });
});
