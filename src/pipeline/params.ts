/** Parameters in the order they are printed. The order is used for matching. */
export const PARAMS = [
  'WBC', 'RBC', 'HGB', 'HCT', 'MCV', 'MCH', 'MCHC', 'RDW-CV', 'RDW-SD',
  'NRBC#', 'NRBC%', 'PLT', 'PCT', 'MPV', 'PDW', 'P-LCC', 'P-LCR',
] as const;

export type Param = (typeof PARAMS)[number];
