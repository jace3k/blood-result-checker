import { config } from '../pipeline/config.ts';
import type { ExtractProgress } from '../pipeline/extract.ts';
import type { Point } from '../pipeline/image.ts';
import { StabilityTracker } from '../pipeline/stability.ts';
import type { Engine } from './engine.ts';
import type { ExtractReply } from './engine.worker.ts';

export type ScanStatus = 'searching' | 'tooSmall' | 'holdStill' | 'locating' | 'reading';

export interface ScanCallbacks {
  /** `progress`: how much of the time to hold still has passed, 0 to 1. */
  onStatus(status: ScanStatus, progress?: number): void;
  /** Name positions as fractions of the picture, for the overlay. */
  onMarks(points: Point[]): void;
  /** The picture taken for reading, or null when the search goes on. */
  onStill(picture: ImageBitmap | null): void;
  onProgress(progress: ExtractProgress): void;
}

const pause = (ms: number, signal: AbortSignal) => new Promise<void>((resolve) => {
  const timer = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(timer); resolve(); }, { once: true });
});

export async function openCamera(video: HTMLVideoElement): Promise<MediaStream> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    // Small print needs every pixel the camera can deliver as video.
    video: { facingMode: 'environment', width: { ideal: 3840 }, height: { ideal: 2160 } },
  });
  video.srcObject = stream;
  await video.play();
  return stream;
}

/**
 * Checks the picture about once a second, never two checks at a time. Once
 * the table stays put, reads a full-resolution frame. Resolves with null if
 * aborted.
 */
export async function scan(
  video: HTMLVideoElement, engine: Engine, signal: AbortSignal, ui: ScanCallbacks,
): Promise<ExtractReply | null> {
  const { live, detect } = config;
  const tracker = new StabilityTracker(config);
  while (!signal.aborted) {
    const started = performance.now();
    const { videoWidth, videoHeight } = video;
    if (videoWidth > 0 && !document.hidden) {
      const width = Math.min(videoWidth, detect.width);
      const height = Math.round((videoHeight * width) / videoWidth);
      const frame = await createImageBitmap(video, { resizeWidth: width, resizeHeight: height, resizeQuality: 'medium' });
      const seen = await engine.detect(frame);
      if (signal.aborted) return null;

      const readable = (seen.textHeight * videoWidth) / width >= live.minTextHeight;
      const names = seen.names.map(([index, p]) => [index, { x: p.x / width, y: p.y / width }] as const);
      ui.onMarks(seen.found ? seen.names.map(([, p]) => ({ x: p.x / width, y: p.y / height })) : []);
      const steady = tracker.push(seen.found && readable ? new Map(names) : null);
      ui.onStatus(!seen.found ? 'searching' : readable ? 'holdStill' : 'tooSmall', tracker.count / live.stableChecks);

      if (steady) {
        const still = await createImageBitmap(video);
        ui.onStill(still);
        const result = await engine.extract(still, (p) => { if (!signal.aborted) ui.onProgress(p); });
        if (signal.aborted) return null;
        // The phone may have moved in the last moment: then keep looking.
        if (result.tableFound && result.cells.some((c) => c.value !== null)) return result;
        tracker.reset();
        ui.onStill(null);
        ui.onStatus('searching');
      }
    } else {
      tracker.reset();
    }
    await pause(Math.max(50, live.intervalMs - (performance.now() - started)), signal);
  }
  return null;
}
