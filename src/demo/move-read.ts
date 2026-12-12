/**
 * Read a browser's saved test-site storage as one snapshot, to carry it to
 * Plot's new address (move-jobs.ts writes it there).
 *
 * This file stands alone (no other Plot code), because the old address runs
 * an older build of the site and gets only this, the sending page and its
 * settings. It never changes the browser's storage: the site database is
 * opened at whatever version it already has, and when it doesn't exist yet
 * nothing is created.
 */

export const MOVE_KIND = "plot-jobs-move";
export const MOVE_VERSION = 1;

export type Snapshot = {
  readonly kind: typeof MOVE_KIND;
  readonly version: typeof MOVE_VERSION;
  /** The address it was read at. */
  readonly from: string;
  /** When it was read (ISO time). */
  readonly at: string;
  /** localStorage keys that start with `plot.`. */
  readonly local: Readonly<Record<string, string>>;
  /** The IndexedDB keeps (the jobs and their backups). */
  readonly keeps: Readonly<Record<string, string>>;
  /** The IndexedDB blobs the keeps refer to. */
  readonly blobs: Readonly<Record<string, string>>;
};

const OWN_PREFIX = "plot.";
/** The site database and its stores (demo-idb.ts). */
const DB = "plot-site";
const KEEPS = "keeps";
const BLOBS = "blobs";
const BLOB_REF = /plot-blob:([A-Za-z0-9_-]+)/g;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every((item) => typeof item === "string");
}

export function isSnapshot(value: unknown): value is Snapshot {
  return (
    isRecord(value) &&
    value.kind === MOVE_KIND &&
    value.version === MOVE_VERSION &&
    typeof value.from === "string" &&
    typeof value.at === "string" &&
    isStringRecord(value.local) &&
    isStringRecord(value.keeps) &&
    isStringRecord(value.blobs)
  );
}

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

export type MoveStorage = {
  readonly indexedDB?: IDBFactory;
  readonly localStorage?: StorageLike;
  readonly from?: string;
  readonly now?: () => Date;
};

function localOf(opts?: MoveStorage): StorageLike | null {
  if (opts?.localStorage) return opts.localStorage;
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** The site database as it is, or null; never creates or upgrades it. */
function openForReading(factory?: IDBFactory): Promise<IDBDatabase | null> {
  const idb = factory ?? (typeof indexedDB !== "undefined" ? indexedDB : undefined);
  if (!idb) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = idb.open(DB);
      // No database here yet: stop, so the open creates nothing.
      req.onupgradeneeded = () => req.transaction?.abort();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readStore(db: IDBDatabase, name: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (!db.objectStoreNames.contains(name)) return out;
  const store = db.transaction(name, "readonly").objectStore(name);
  const [keys, values] = await Promise.all([request(store.getAllKeys()), request(store.getAll())]);
  keys.forEach((key, index) => {
    const value = values[index];
    if (typeof key === "string" && typeof value === "string") out[key] = value;
  });
  return out;
}

/** Read this browser's saved site storage. */
export async function readSnapshot(opts?: MoveStorage): Promise<Snapshot> {
  const store = localOf(opts);
  const local: Record<string, string> = {};
  if (store) {
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (!key || !key.startsWith(OWN_PREFIX) || key.startsWith("plot.suite.auth")) continue;
      const value = store.getItem(key);
      if (value !== null) local[key] = value;
    }
  }
  let keeps: Record<string, string> = {};
  const blobs: Record<string, string> = {};
  const db = await openForReading(opts?.indexedDB);
  if (db) {
    try {
      keeps = await readStore(db, KEEPS);
      const all = await readStore(db, BLOBS);
      // Only the blobs a job or backup uses; the rest are left over from deleted jobs.
      for (const text of [...Object.values(keeps), ...Object.values(local)]) {
        for (const match of text.matchAll(BLOB_REF)) {
          const id = match[1]!;
          if (all[id] !== undefined) blobs[id] = all[id]!;
        }
      }
    } finally {
      db.close();
    }
  }
  return {
    kind: MOVE_KIND,
    version: MOVE_VERSION,
    from: opts?.from ?? (typeof location === "undefined" ? "" : location.origin),
    at: (opts?.now?.() ?? new Date()).toISOString(),
    local,
    keeps,
    blobs,
  };
}
