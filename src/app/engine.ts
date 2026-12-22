import type { ExtractProgress } from '../pipeline/extract.ts';
import type { DetectReply, EngineRequest, ExtractReply } from './engine.worker.ts';

type OnProgress = (progress: ExtractProgress) => void;
type Pending = { resolve: (reply: never) => void; reject: (error: Error) => void; onProgress?: OnProgress };

/** Main-thread side of engine.worker.ts. */
export class Engine {
  private worker: Worker | undefined;
  private ready: Promise<unknown> | undefined;
  private pending = new Map<number, Pending>();
  private nextId = 0;

  /** Loads the recognition files. Safe to call often; retries after failure. */
  start(): Promise<unknown> {
    if (!this.ready) {
      this.worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }: MessageEvent<{ id: number; reply: never; error?: string; progress?: ExtractProgress }>) => {
        const entry = this.pending.get(data.id);
        if (data.progress) {
          entry?.onProgress?.(data.progress);
          return;
        }
        this.pending.delete(data.id);
        if (data.error === undefined) entry?.resolve(data.reply);
        else entry?.reject(new Error(data.error));
      };
      this.worker.onerror = (event) => this.stop(new Error(event.message || 'Engine failed to start'));
      const assets = new URL('tesseract/', document.baseURI).href;
      this.ready = this.send<null>({ type: 'init', assets }).catch((error: Error) => {
        this.stop(error);
        throw error;
      });
    }
    return this.ready;
  }

  async detect(picture: ImageBitmap): Promise<DetectReply> {
    await this.start();
    return this.send({ type: 'detect', picture }, [picture]);
  }

  async extract(picture: ImageBitmap, onProgress?: OnProgress): Promise<ExtractReply> {
    await this.start();
    return this.send({ type: 'extract', picture }, [picture], onProgress);
  }

  private send<T>(request: EngineRequest, transfer: Transferable[] = [], onProgress?: OnProgress): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject, onProgress });
      this.worker!.postMessage({ id, request }, transfer);
    });
  }

  private stop(error: Error): void {
    this.worker?.terminate();
    this.ready = undefined;
    for (const entry of this.pending.values()) entry.reject(error);
    this.pending.clear();
  }
}
