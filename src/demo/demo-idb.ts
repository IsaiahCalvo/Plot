/**
 * The test site's big keeps, the jobs and their backups, in IndexedDB rather
 * than localStorage. localStorage holds about 5 million characters for the
 * whole site; one fresh job with a placed plan PDF took 2.8 million and its
 * backups 1.9 million, so the backups were dropped without a word
 * (2026-10-21). IndexedDB is allowed a share of the disk (MDN, "Storage
 * quotas and eviction criteria"), and the site asks for persistent storage so
 * the browser does not clear it to make room.
 *
 * The rest of the demo reads these keeps without waiting: `openBigKeeps`
 * reads them into memory before the app starts, a write updates memory at
 * once and goes down to IndexedDB after, and a write that fails says so on
 * the page instead of losing the work quietly.
 */

const DB = "plot-site";
const STORE = "keeps";

export type BigKeeps = Pick<Storage, "getItem" | "setItem" | "removeItem"> & {
  /** Read `key` again from IndexedDB: another tab saved. */
  refresh(key: string): Promise<void>;
  /** Resolves when every write so far is down (tests, page hide). */
  settled(): Promise<void>;
};

type Fail = (key: string, error: unknown) => void;
type Ok = (key: string) => void;

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function read(db: IDBDatabase, key: string): Promise<string | null> {
  const value = await request(db.transaction(STORE, "readonly").objectStore(STORE).get(key));
  return typeof value === "string" ? value : null;
}

function write(db: IDBDatabase, key: string, value: string | null): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    if (value === null) store.delete(key);
    else store.put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function fromLocal(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function dropLocal(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Nothing to free.
  }
}

/**
 * Open the keeps for `keys`. A value still in localStorage (a site from
 * before, or a walk script that seeds jobs there) is taken over: written to
 * IndexedDB, then removed from localStorage to give back its room. With no
 * IndexedDB the keeps stay in localStorage, as before.
 */
export async function openBigKeeps(keys: readonly string[], on: { fail: Fail; ok: Ok }): Promise<BigKeeps> {
  const db = await openDb();
  const memory = new Map<string, string | null>();
  const queued = new Map<string, string | null>();
  const running = new Map<string, Promise<void>>();
  if (db) {
    for (const key of keys) {
      const local = fromLocal(key);
      if (local !== null) {
        memory.set(key, local);
        try {
          await write(db, key, local);
          dropLocal(key);
        } catch (error) {
          on.fail(key, error);
        }
      } else {
        memory.set(key, await read(db, key).catch(() => null));
      }
    }
  }
  const flush = (key: string): Promise<void> => {
    const now = running.get(key);
    if (now) return now;
    if (!db || !queued.has(key)) return Promise.resolve();
    const value = queued.get(key) ?? null;
    queued.delete(key);
    const run = write(db, key, value)
      .then(() => on.ok(key))
      .catch((error: unknown) => on.fail(key, error))
      .finally(() => {
        running.delete(key);
        if (queued.has(key)) void flush(key);
      });
    running.set(key, run);
    return run;
  };
  const put = (key: string, value: string | null): void => {
    if (!db) {
      try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
        on.ok(key);
      } catch (error) {
        on.fail(key, error);
      }
      return;
    }
    memory.set(key, value);
    queued.set(key, value);
    void flush(key);
  };
  return {
    getItem: (key) => (db ? (memory.get(key) ?? null) : fromLocal(key)),
    setItem: (key, value) => put(key, value),
    removeItem: (key) => put(key, null),
    async refresh(key) {
      if (!db || queued.has(key) || running.has(key)) return;
      memory.set(key, await read(db, key).catch(() => memory.get(key) ?? null));
    },
    async settled() {
      while (running.size > 0) await Promise.all(running.values());
    },
  };
}

/** Ask the browser not to clear the site's keeps to make room (MDN, StorageManager.persist()). */
export function askToKeep(): void {
  try {
    void navigator.storage?.persist?.().catch(() => false);
  } catch {
    // Not offered here: the keeps still work, the browser may just clear them under pressure.
  }
}
