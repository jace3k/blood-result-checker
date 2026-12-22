export interface ReadSettings {
  /** Text height the value is scaled to for OCR, px. */
  textHeight: number;
  /** Gaussian blur, px at that scale. */
  blurSigma: number;
  /** Where paper turns pure white, between ink (0) and paper (1). */
  whitePoint: number;
}

/**
 * Every tuning parameter of the pipeline lives here.
 *
 * Current values were tuned on synthetic images only. Retune on real photos
 * (`npm run accuracy -- photos`) before trusting them.
 *
 * "text height" (th) means the height of a capital letter or digit.
 */
export interface PipelineConfig {
  live: {
    /** Shortest time between two checks of the camera picture, ms. */
    intervalMs: number;
    /** Checks in a row that must see the table in the same place. */
    stableChecks: number;
    /** Movement still counted as "the same place", fraction of width. */
    stableTolerance: number;
    /** Text smaller than this in the full picture is too small, px. */
    minTextHeight: number;
  };
  detect: {
    /** Width of the frame used for the first detection pass, px. */
    width: number;
    /** Page segmentation mode for detection (11 = sparse text). */
    psm: string;
    /** Background estimate radius, as a fraction of frame width. */
    backgroundRadius: number;
    /** Skew search range and steps, degrees. */
    skewRange: number;
    skewCoarseStep: number;
    skewFineStep: number;
    /** Minimum aligned parameter names for the table to count as found. */
    minNames: number;
    /** Similarity (0-1) from which a word can be a parameter name. */
    nameSimilarity: number;
    /** Similarity (0-1) from which a word can be a column header. */
    headerSimilarity: number;
    /** Allowed distance of a name from the common left edge, th. */
    alignTolerance: number;
    /** Steepest slant of the left edge (dx/dy) after deskewing. */
    maxEdgeSlant: number;
  };
  refine: {
    /** Text height wanted in the second, zoomed-in detection pass, px. */
    textHeight: number;
    /** Upper bound for the second pass width, px. */
    maxWidth: number;
  };
  locate: {
    /** How far a number may sit sideways from the expected column, th. */
    columnTolerance: number;
    /** How far a number may sit vertically from the expected line, rows. */
    lineTolerance: number;
    /** Rows that may be added past the first or last name that was read. */
    maxExtrapolatedRows: number;
  };
  cell: {
    /** Text height the cell is cut out at, px. */
    textHeight: number;
    /** The reading that is reported. */
    main: ReadSettings;
    /** A second reading that must agree with the first. */
    check: ReadSettings;
    /** Row/column brightness taken as paper when removing creases (0-1). */
    streakPercentile: number;
    /** Page segmentation mode (7 = single line) and allowed characters. */
    psm: string;
    whitelist: string;
    /** Cell half-height and left margin, th. */
    halfHeight: number;
    marginLeft: number;
    /** Cell width if the "Jednostki" header was not found, th. */
    defaultWidth: number;
    /** Empty space that separates a value from other marks, th. */
    wordGap: number;
    /** White border around the value, th. */
    padding: number;
    /** Off-centre values up to this far from their line are re-centred, th. */
    maxShift: number;
    /** Minimum ink/paper difference (0-255) for a cell to hold text. */
    minContrast: number;
    /** Readings below this Tesseract confidence (0-100) are flagged. */
    minConfidence: number;
  };
  range: {
    /** Column width, th. */
    width: number;
    /** Empty space that may surround the dash, th. */
    wordGap: number;
    /** Limits further than this factor from typical adult ones are flagged. */
    maxTypicalRatio: number;
  };
  glyphs: {
    /** A digit is odd if another digit's shape fits better by this much. */
    margin: number;
    /** Assumed fit (0-1) of a digit that occurs nowhere else on the page. */
    unknownDigit: number;
  };
  validate: {
    /** Slack on top of the exact rounding error, as a fraction. */
    relativeTolerance: number;
  };
}

export const config: PipelineConfig = {
  live: { intervalMs: 1000, stableChecks: 3, stableTolerance: 0.012, minTextHeight: 14 },
  detect: {
    width: 1200,
    psm: '11',
    backgroundRadius: 0.02,
    skewRange: 20,
    skewCoarseStep: 1,
    skewFineStep: 0.2,
    minNames: 5,
    nameSimilarity: 0.6,
    headerSimilarity: 0.6,
    alignTolerance: 1.5,
    maxEdgeSlant: 0.35,
  },
  refine: { textHeight: 26, maxWidth: 2400 },
  locate: { columnTolerance: 3, lineTolerance: 0.4, maxExtrapolatedRows: 2 },
  cell: {
    textHeight: 36,
    main: { textHeight: 32, blurSigma: 1.4, whitePoint: 0.75 },
    check: { textHeight: 28, blurSigma: 0.8, whitePoint: 0.9 },
    streakPercentile: 0.7,
    psm: '7',
    whitelist: '0123456789,',
    halfHeight: 1.05,
    marginLeft: 2,
    defaultWidth: 7,
    wordGap: 0.95,
    padding: 0.6,
    maxShift: 0.7,
    minContrast: 40,
    minConfidence: 60,
  },
  range: { width: 14, wordGap: 1.9, maxTypicalRatio: 1.6 },
  glyphs: { margin: 0, unknownDigit: 0.9 },
  validate: { relativeTolerance: 0.005 },
};
