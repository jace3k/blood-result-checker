import type { Ranges } from '../insights/assess.ts';
import type { Param } from '../pipeline/params.ts';

/** Everything that is ever stored: confirmed numbers and dates, no images. */
export interface SavedResult {
  id: number;
  /** Date of the test, YYYY-MM-DD, as entered by the user. */
  date: string;
  /** When it was saved, ISO 8601. */
  savedAt: string;
  /** As printed, with a decimal comma. Empty fields are left out. */
  values: Partial<Record<Param, string>>;
  /** The lab's ranges. Missing in results saved by the first version. */
  ranges?: Ranges;
}

const STORE = 'results';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('blood-results', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      // Only a completed transaction means the data is really stored.
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export async function saveResult(result: Omit<SavedResult, 'id'>): Promise<SavedResult> {
  const id = await run('readwrite', (store) => store.add(result));
  // Ask the browser not to clear the data when storage runs low.
  await navigator.storage?.persist?.().catch(() => false);
  return { ...result, id: Number(id) };
}

/** Newest test first. */
export async function listResults(): Promise<SavedResult[]> {
  const all = await run<SavedResult[]>('readonly', (store) => store.getAll());
  return all.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

export async function deleteResult(id: number): Promise<void> {
  await run('readwrite', (store) => store.delete(id));
}
