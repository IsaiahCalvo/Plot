/**
 * The test site's big keeps, the jobs and their backups, in IndexedDB rather
 * than localStorage. localStorage holds about 5 million characters for the
 * whole site; one fresh job with a placed plan PDF took 2.8 million and its
 * backups 1.9 million, so the backups were dropped without a word
 * (2026-10-21). IndexedDB is allowed a share of the disk (MDN, "Storage
 * quotas and eviction criteria"), and the site asks for persistent storage so
 * the browser does not clear it to make room.
 *
 * Large `bytesBase64` payloads (PDF floor plans, photos, attachments) live in
 * a content-addressed `"blobs"` object store keyed by content hash. Each unique
 * file is written once and referenced from `"keeps"` as `plot-blob:<id>`, so
 * autosaving edits or rotating backups never re-serializes or rewrites
 * unchanged multi-MB PDFs.
 *
 * The rest of the demo reads these keeps without waiting: `openBigKeeps`
 * reads them into memory before the app starts, a write updates memory at
 * once and goes down to IndexedDB after, and a write that fails says so on
 * the page instead of losing the work quietly.
 */

import { collectReferencedBlobIds } from "../document/blob-dedupe.ts";
import { dropWhole, getWhole, partsFor, putWhole, wholeValues } from "./idb-parts.ts";

const DB = "plot-site";
const DB_VERSION = 2;
const STORE = "keeps";
const BLOB_STORE = "blobs";

export type BigKeeps = Pick<Storage, "getItem" | "setItem" | "removeItem"> & {
  /** True when IndexedDB holds a dedicated content-addressed blob store. */
  readonly hasBlobPool?: boolean;
  /** Read a hydrated content-addressed blob by id. */
  getBlob?(id: string): string | undefined;
  /** The blobs of `ids` that are not known to be down yet. */
  blobsOnWay?(ids: ReadonlySet<string>): Map<string, string>;
  /** Persist any new blobs (skips blobs already written to IndexedDB). */
  putBlobs?(entries: ReadonlyMap<string, string>): void;
  /** Delete stored blobs no longer referenced by any live keep. */
  pruneBlobs?(liveIds: ReadonlySet<string>): void;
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

/** The site database, opened (and upgraded) the same way the keeps open it; null with no IndexedDB. */
export function openSiteDb(factory?: IDBFactory): Promise<IDBDatabase | null> {
  return openDb(factory);
}

/** The object store names inside the site database (move-jobs.ts copies both). */
export const SITE_STORES = { keeps: STORE, blobs: BLOB_STORE } as const;

function openDb(factory?: IDBFactory): Promise<IDBDatabase | null> {
  const idb = factory ?? (typeof indexedDB !== "undefined" ? indexedDB : undefined);
  if (!idb) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = idb.open(DB, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
        if (!db.objectStoreNames.contains(BLOB_STORE)) db.createObjectStore(BLOB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function read(db: IDBDatabase, key: string): Promise<string | null> {
  return getWhole(db.transaction(STORE, "readonly").objectStore(STORE), key, request);
}

function write(db: IDBDatabase, key: string, value: string | null): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    if (value === null) store.delete(key);
    else putWhole(store, key, value);
    // Committed now, not when the page next has a turn: a closing page has none, and its last save was dropped (#942).
    tx.commit?.();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function readAllBlobs(db: IDBDatabase): Promise<Map<string, string>> {
  if (!db.objectStoreNames.contains(BLOB_STORE)) return new Map();
  const tx = db.transaction(BLOB_STORE, "readonly");
  const store = tx.objectStore(BLOB_STORE);
  const [keys, values] = await Promise.all([request(store.getAllKeys()), request(store.getAll())]);
  return wholeValues(keys, values).values;
}

async function readMissingBlobs(db: IDBDatabase, ids: readonly string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (ids.length === 0 || !db.objectStoreNames.contains(BLOB_STORE)) return out;
  const tx = db.transaction(BLOB_STORE, "readonly");
  const store = tx.objectStore(BLOB_STORE);
  const results = await Promise.all(ids.map((id) => getWhole(store, id, request).catch(() => null)));
  for (let i = 0; i < ids.length; i += 1) {
    const v = results[i];
    if (typeof v === "string") out.set(ids[i]!, v);
  }
  return out;
}

function writeBlobsBatch(db: IDBDatabase, entries: readonly (readonly [string, string])[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, "readwrite");
    const store = tx.objectStore(BLOB_STORE);
    for (const [id, value] of entries) putWhole(store, id, value);
    tx.commit?.();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

function deleteBlobsBatch(db: IDBDatabase, entries: readonly (readonly [string, string])[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, "readwrite");
    const store = tx.objectStore(BLOB_STORE);
    for (const [id, value] of entries) dropWhole(store, id, partsFor(value.length));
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
export async function openBigKeeps(
  keys: readonly string[],
  on: { fail: Fail; ok: Ok },
  opts?: { indexedDB?: IDBFactory },
): Promise<BigKeeps> {
  const db = await openDb(opts?.indexedDB);
  const memory = new Map<string, string | null>();
  const persistedValues = new Map<string, string | null>();
  const queued = new Map<string, string | null>();
  const running = new Map<string, Promise<void>>();
  const blobMemory = new Map<string, string>();
  const persistedBlobs = new Set<string>();
  const queuedBlobs = new Map<string, string>();
  let blobFlushRunning: Promise<void> | null = null;
  const blobPruneRunning = new Set<Promise<void>>();
  let blobTrouble: unknown = null;

  if (db) {
    const loadedBlobs = await readAllBlobs(db).catch(() => new Map<string, string>());
    for (const [id, data] of loadedBlobs) {
      blobMemory.set(id, data);
      persistedBlobs.add(id);
    }
    for (const key of keys) {
      const local = fromLocal(key);
      if (local !== null) {
        memory.set(key, local);
        try {
          await write(db, key, local);
          persistedValues.set(key, local);
          dropLocal(key);
        } catch (error) {
          on.fail(key, error);
        }
      } else {
        const stored = await read(db, key).catch(() => null);
        memory.set(key, stored);
        persistedValues.set(key, stored);
      }
    }
  }

  const flushBlobs = (): Promise<void> => {
    if (blobFlushRunning) return blobFlushRunning;
    if (!db || queuedBlobs.size === 0) return Promise.resolve();
    const batch = [...queuedBlobs.entries()];
    queuedBlobs.clear();
    const run = writeBlobsBatch(db, batch)
      .then(() => {
        for (const [id] of batch) persistedBlobs.add(id);
      })
      .catch((error: unknown) => {
        // The keep that needs them says so (`flush`), and its next save sends them again.
        blobTrouble = error;
      })
      .finally(() => {
        blobFlushRunning = null;
        if (queuedBlobs.size > 0) void flushBlobs();
      });
    blobFlushRunning = run;
    return run;
  };

  const flush = (key: string): Promise<void> => {
    const now = running.get(key);
    if (now) return now;
    if (!db || !queued.has(key)) return Promise.resolve();
    const value = queued.get(key) ?? null;
    queued.delete(key);
    // Ensure any newly referenced blobs land in IndexedDB before the keep references them.
    const waitBlobs = async (): Promise<void> => {
      while (blobFlushRunning || queuedBlobs.size > 0) {
        await flushBlobs();
      }
      // A plan that didn't go down keeps the jobs that use it from going down either: the last good save stays, and Plot
      // says Not saved. It said Saved, and the jobs then pointed at a plan that was not there.
      const notDown = [...blobMemory.keys()].filter((id) => !persistedBlobs.has(id));
      if (notDown.length === 0) return;
      const used = collectReferencedBlobIds(value);
      if (notDown.some((id) => used.has(id))) throw blobTrouble ?? new Error("A plan was not written");
    };
    const run = waitBlobs()
      .then(() => write(db, key, value))
      .then(() => {
        persistedValues.set(key, value);
        on.ok(key);
      })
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
    // Skip redundant IndexedDB transactions when the exact value is already persisted.
    if (persistedValues.has(key) && persistedValues.get(key) === value && !queued.has(key) && !running.has(key)) {
      return;
    }
    queued.set(key, value);
    void flush(key);
  };

  const hasBlobPool = Boolean(db && db.objectStoreNames.contains(BLOB_STORE));

  return {
    hasBlobPool,
    getItem: (key) => (db ? (memory.get(key) ?? null) : fromLocal(key)),
    setItem: (key, value) => put(key, value),
    removeItem: (key) => put(key, null),
    getBlob: (id) => blobMemory.get(id),
    blobsOnWay: (ids) => new Map([...ids].filter((id) => blobMemory.has(id) && !persistedBlobs.has(id)).map((id) => [id, blobMemory.get(id)!])),
    putBlobs: (entries) => {
      if (!hasBlobPool || entries.size === 0) return;
      let added = false;
      for (const [id, value] of entries) {
        blobMemory.set(id, value);
        if (!persistedBlobs.has(id) && !queuedBlobs.has(id)) {
          queuedBlobs.set(id, value);
          added = true;
        }
      }
      if (added) void flushBlobs();
    },
    pruneBlobs: (liveIds) => {
      if (!hasBlobPool || !db) return;
      const stale = [...blobMemory].filter(([id]) => !liveIds.has(id) && !queuedBlobs.has(id));
      if (stale.length === 0) return;
      for (const [id] of stale) {
        blobMemory.delete(id);
        persistedBlobs.delete(id);
      }
      const task = deleteBlobsBatch(db, stale)
        .catch(() => undefined)
        .finally(() => {
          blobPruneRunning.delete(task);
        });
      blobPruneRunning.add(task);
    },
    async refresh(key) {
      if (!db || queued.has(key) || running.has(key)) return;
      const fresh = await read(db, key).catch(() => memory.get(key) ?? null);
      if (hasBlobPool && fresh) {
        const missing = [...collectReferencedBlobIds(fresh)].filter((id) => !blobMemory.has(id));
        if (missing.length > 0) {
          const loaded = await readMissingBlobs(db, missing).catch(() => new Map<string, string>());
          for (const [id, value] of loaded) {
            blobMemory.set(id, value);
            persistedBlobs.add(id);
          }
        }
      }
      memory.set(key, fresh);
      persistedValues.set(key, fresh);
    },
    async settled() {
      while (running.size > 0 || blobFlushRunning || queuedBlobs.size > 0 || blobPruneRunning.size > 0) {
        const tasks: Promise<unknown>[] = [...running.values(), ...blobPruneRunning];
        if (blobFlushRunning) tasks.push(blobFlushRunning);
        else if (queuedBlobs.size > 0) tasks.push(flushBlobs());
        await Promise.all(tasks);
      }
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
