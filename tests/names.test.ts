import { describe, expect, it } from 'vitest';
import { exactParam, similarity } from '../src/pipeline/names.ts';
import { PARAMS } from '../src/pipeline/params.ts';

describe('exactParam', () => {
  it('recognises every name, ignoring case and dash style', () => {
    PARAMS.forEach((p, i) => {
      expect(exactParam(p)).toBe(i);
      expect(exactParam(p.toLowerCase().replace('-', '—'))).toBe(i);
    });
  });
  it('does not accept near misses', () => {
    for (const text of ['MCY', 'NRBC', 'PLC', 'P-LC', '']) expect(exactParam(text)).toBe(-1);
  });
});

describe('similarity', () => {
  it('forgives characters OCR confuses more than others', () => {
    expect(similarity('HG8', 'HGB')).toBeGreaterThan(similarity('HGX', 'HGB'));
    expect(similarity('NRBCH', 'NRBC#')).toBeGreaterThan(similarity('NRBCH', 'NRBC%'));
  });
  it('is 0 for text without usable characters', () => {
    expect(similarity('...', 'WBC')).toBe(0);
  });
});
