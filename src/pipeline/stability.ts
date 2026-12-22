import type { PipelineConfig } from './config.ts';
import { median } from './detect.ts';
import type { Point } from './image.ts';

/** Name positions as fractions of the picture width, by index in PARAMS. */
export type NamePositions = Map<number, Point>;

/** Tells when the table has stayed in one place for several checks. */
export class StabilityTracker {
  private last: NamePositions | null = null;
  /** Checks in a row that agreed, including the first. */
  count = 0;
  private readonly cfg: PipelineConfig;

  constructor(cfg: PipelineConfig) {
    this.cfg = cfg;
  }

  /** Pass null when no table was found. */
  push(positions: NamePositions | null): boolean {
    this.count = positions ? (this.last && this.matches(this.last, positions) ? this.count + 1 : 1) : 0;
    this.last = positions;
    return this.count >= this.cfg.live.stableChecks;
  }

  reset(): void {
    this.push(null);
  }

  private matches(a: NamePositions, b: NamePositions): boolean {
    const moves: number[] = [];
    for (const [index, p] of a) {
      const q = b.get(index);
      if (q) moves.push(Math.hypot(p.x - q.x, p.y - q.y));
    }
    return moves.length >= this.cfg.detect.minNames && median(moves) < this.cfg.live.stableTolerance;
  }
}
