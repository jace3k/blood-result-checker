import { describe, expect, it } from 'vitest';
import { pickLanguage } from '../src/app/i18n.ts';
import { config } from '../src/pipeline/config.ts';
import { StabilityTracker, type NamePositions } from '../src/pipeline/stability.ts';

describe('pickLanguage', () => {
  it('follows the browser, in its order of preference', () => {
    expect(pickLanguage(null, ['pl-PL', 'en-US'])).toBe('pl');
    expect(pickLanguage(null, ['de-DE', 'en-GB', 'pl'])).toBe('en');
  });
  it('falls back to English', () => expect(pickLanguage(null, ['de', 'fr'])).toBe('en'));
  it('prefers the saved choice, unless it is invalid', () => {
    expect(pickLanguage('en', ['pl'])).toBe('en');
    expect(pickLanguage('xx', ['pl'])).toBe('pl');
  });
});

describe('StabilityTracker', () => {
  const at = (shift: number, count = 8): NamePositions =>
    new Map(Array.from({ length: count }, (_, i) => [i, { x: 0.1 + shift, y: 0.2 + i * 0.03 }]));
  const feed = (...frames: (NamePositions | null)[]) => {
    const tracker = new StabilityTracker(config);
    return frames.map((f) => tracker.push(f));
  };
  it('reports stability after three matching checks', () => {
    expect(feed(at(0), at(0.002), at(0.001))).toEqual([false, false, true]);
  });
  it('starts again after movement or a lost table', () => {
    expect(feed(at(0), at(0), at(0.1), at(0.1), at(0.1))).toEqual([false, false, false, false, true]);
    expect(feed(at(0), at(0), null, at(0), at(0))).toEqual([false, false, false, false, false]);
  });
  it('needs enough names in common', () => {
    expect(feed(at(0, 4), at(0, 4), at(0, 4))).toEqual([false, false, false]);
  });
});
