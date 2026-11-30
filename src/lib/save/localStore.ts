// Save lokal di IndexedDB (mode lokal). Fase 4 memindahkan data ini ke akun saat login pertama.
export interface SaveRecord<T = unknown> {
  slot: 1 | 2 | 3;
  userId: string;
  savedAt: number;
  version: number;
  data: T;
}

const DB_NAME = 'k-agency-story';
const STORE = 'saves';
const DB_VERSION = 1;

function openDb(factory: IDBFactory = indexedDB): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = factory.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: ['userId', 'slot'] });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<R>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<R>,
  factory?: IDBFactory,
): Promise<R> {
  return openDb(factory).then(
    (db) =>
      new Promise<R>((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const req = fn(tx.objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        tx.oncomplete = () => db.close();
      }),
  );
}

export function createLocalStore(factory?: IDBFactory) {
  return {
    async put<T>(record: SaveRecord<T>): Promise<void> {
      await run('readwrite', (s) => s.put(record), factory);
    },
    async get<T>(userId: string, slot: 1 | 2 | 3): Promise<SaveRecord<T> | null> {
      const r = await run<SaveRecord<T> | undefined>('readonly', (s) => s.get([userId, slot]), factory);
      return r ?? null;
    },
    async list(userId: string): Promise<SaveRecord[]> {
      const all = await run<SaveRecord[]>('readonly', (s) => s.getAll(), factory);
      return all.filter((r) => r.userId === userId).sort((a, b) => a.slot - b.slot);
    },
    async remove(userId: string, slot: 1 | 2 | 3): Promise<void> {
      await run('readwrite', (s) => s.delete([userId, slot]), factory);
    },
  };
}
