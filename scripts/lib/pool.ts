import { availableParallelism } from 'node:os';
import { parentPort, Worker } from 'node:worker_threads';

/**
 * Runs tasks in worker threads and keeps their order. Few threads on purpose:
 * OCR saturates a laptop's power budget at about two, more only add overhead.
 */
export async function runPool<Task, Result>(
  script: string, tasks: Task[], onDone?: (done: number) => void,
): Promise<Result[]> {
  const results: Result[] = [];
  let next = 0;
  let done = 0;
  const size = Math.min(tasks.length, Math.max(1, Math.floor(availableParallelism() / 4)));
  await Promise.all(Array.from({ length: size }, () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL(script, import.meta.url));
    let current = -1;
    const give = () => {
      if (next >= tasks.length) {
        void worker.terminate().then(() => resolve());
        return;
      }
      current = next++;
      worker.postMessage(tasks[current]);
    };
    worker.on('message', (result: Result) => {
      results[current] = result;
      onDone?.(++done);
      give();
    });
    worker.on('error', reject);
    give();
  })));
  return results;
}

/** The other side: answers every task with the result of `handle`. */
export function serve<Task, Result>(handle: (task: Task) => Promise<Result>): void {
  parentPort!.on('message', (task: Task) => {
    // An unhandled rejection reaches runPool as the worker's error event.
    void handle(task).then((result) => parentPort!.postMessage(result));
  });
}
