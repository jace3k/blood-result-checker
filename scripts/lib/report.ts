/** Makes up a report: values, and the printed page as SVG. */
import { PARAMS, type Param } from '../../src/pipeline/params.ts';

export type Rng = () => number;

/** Small seeded generator, so the same seed always gives the same images. */
export function createRng(seed: number): Rng {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const between = (rng: Rng, min: number, max: number): number => min + rng() * (max - min);
const pick = <T>(rng: Rng, items: readonly T[]): T => items[Math.floor(rng() * items.length)]!;

export type Values = Record<Param, string>;

const print = (value: number, decimals: number): string => value.toFixed(decimals).replace('.', ',');

export function makeValues(rng: Rng): Values {
  const rbc = between(rng, 3.2, 6.1);
  const mcv = between(rng, 72, 104);
  const mchc = between(rng, 30.5, 36.5);
  const hct = (rbc * mcv) / 10;
  const hgb = (hct * mchc) / 100;
  const plt = between(rng, 75, 520);
  const mpv = between(rng, 7.2, 13.4);
  const plcr = between(rng, 11, 48);
  const wbc = between(rng, 2.1, 15.8);
  const nrbc = rng() < 0.6 ? 0 : between(rng, 0.01, 0.09);
  const hctDecimals = pick(rng, [1, 2]);
  return {
    WBC: print(wbc, 2),
    RBC: print(rbc, 2),
    HGB: print(hgb, 1),
    HCT: print(hct, hctDecimals),
    MCV: print(mcv, 1),
    MCH: print((hgb / rbc) * 10, 1),
    MCHC: print(mchc, 1),
    'RDW-CV': print(between(rng, 11, 19), 1),
    'RDW-SD': print(between(rng, 35, 58), 1),
    'NRBC#': print(nrbc, 2),
    'NRBC%': print((nrbc / wbc) * 100, 1),
    PLT: print(plt, 0),
    PCT: print((plt * mpv) / 10000, 2),
    MPV: print(mpv, 1),
    PDW: print(between(rng, 9, 21), 1),
    'P-LCC': print((plt * plcr) / 100, 0),
    'P-LCR': print(plcr, 1),
  };
}

const UNITS: Record<Param, [unit: string, reference: string]> = {
  WBC: ['10^3/µl', '4,00 - 10,00'],
  RBC: ['10^6/µl', '3,80 - 5,80'],
  HGB: ['g/dl', '11,5 - 17,0'],
  HCT: ['%', '35,0 - 52,0'],
  MCV: ['fl', '80,0 - 99,0'],
  MCH: ['pg', '27,0 - 34,0'],
  MCHC: ['g/dl', '32,0 - 36,0'],
  'RDW-CV': ['%', '11,5 - 14,5'],
  'RDW-SD': ['fl', '37,0 - 54,0'],
  'NRBC#': ['10^3/µl', '0,00 - 0,03'],
  'NRBC%': ['%', '0,0 - 0,5'],
  PLT: ['10^3/µl', '150 - 400'],
  PCT: ['%', '0,17 - 0,35'],
  MPV: ['fl', '9,0 - 13,0'],
  PDW: ['fl', '9,0 - 17,0'],
  'P-LCC': ['10^3/µl', '30 - 90'],
  'P-LCR': ['%', '13,0 - 43,0'],
};

/** Printed ranges the way the pipeline reports them, without spaces. */
export const RANGES = Object.fromEntries(
  PARAMS.map((p) => [p, UNITS[p][1].replaceAll(' ', '')]),
) as Record<Param, string>;

export const PAGE = { width: 2100, height: 2970 };

const FONTS = ['DejaVu Sans Mono', 'Ubuntu Mono', 'Ubuntu Sans Mono'] as const;

/** Fonts take turns, so any three reports in a row cover all of them. */
export function renderSvg(values: Values, report: number, rng: Rng): string {
  const font = FONTS[report % FONTS.length]!;
  // Ubuntu Mono is drawn smaller than the others at the same nominal size.
  const size = between(rng, 34, 42) * (font === 'Ubuntu Mono' ? 1.15 : 1);
  const line = size * between(rng, 1.4, 1.85);
  const char = size * (font === 'Ubuntu Mono' ? 0.5 : 0.602);
  const left = between(rng, 150, 260);
  const top = between(rng, 620, 900);
  const resultCol = pick(rng, [12, 14, 16]);
  const unitCol = resultCol + pick(rng, [10, 12]);
  const refCol = unitCol + pick(rng, [12, 14]);
  const ink = Math.round(between(rng, 15, 70));

  const text = (content: string, col: number, y: number) =>
    `<text x="${(left + col * char).toFixed(1)}" y="${y.toFixed(1)}">${content}</text>`;
  const row = (cells: [string, string, string, string], y: number) =>
    [0, resultCol, unitCol, refCol].map((col, i) => text(cells[i]!, col, y)).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${PAGE.width}" height="${PAGE.height}">
<rect width="100%" height="100%" fill="#f4f4f4"/>
<g font-family="${font}" font-size="${size.toFixed(1)}" fill="rgb(${ink},${ink},${ink})">
${text('DANE SYNTETYCZNE - WARTOŚCI ZMYŚLONE', 0, 260)}
${text('Pacjent: TESTOWY PRZYKŁAD', 0, 260 + line * 1.5)}
${text('Data: 01.01.2000  Nr: 000000', 0, 260 + line * 2.5)}
${text('Morfologia krwi', 0, top - line * 1.6)}
${row(['Parametr', 'Wynik', 'Jednostki', 'Wartości referencyjne'], top)}
${PARAMS.map((p, i) => row([p, values[p], ...UNITS[p]], top + line * (i + 1.3))).join('\n')}
${text('Koniec wydruku testowego', 0, top + line * 20)}
</g></svg>`;
}
