/**
 * The whole set's small pictures, kept in this browser between visits, so a job opened again shows every
 * Sheet at once. Each is a small file by job path and Sheet. They are copies of what the job draws:
 * losing them only costs drawing them again, so every call here fails quietly.
 */

export type KeptPicture = { readonly sheetId: string; readonly mark: string; readonly file: Blob };

type Row = KeptPicture & { readonly key: string; readonly job: string; readonly at: number };

const DB = "plot-set-pictures";
const PAGES = "pages";
/** Jobs kept, by last use. A 73 Sheet job's pictures take about 3 MB. */
const KEEP_JOBS = 30;

let opening: Promise<IDBDatabase | null> | null = null;

function database(): Promise<IDBDatabase | null> {
  opening ??= new Promise((resolve) => {
    try {
      const ask = indexedDB.open(DB, 1);
      ask.onupgradeneeded = () => {
        ask.result.createObjectStore(PAGES, { keyPath: "key" }).createIndex("job", "job");
      };
      ask.onsuccess = () => {
        ask.result.onversionchange = () => ask.result.close();
        resolve(ask.result);
      };
      ask.onerror = () => resolve(null);
      ask.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  return opening;
}

export async function readPictures(job: string): Promise<KeptPicture[]> {
  const db = await database();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const ask = db.transaction(PAGES).objectStore(PAGES).index("job").getAll(job);
      ask.onsuccess = () => resolve(ask.result as Row[]);
      ask.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function keepPicture(job: string, picture: KeptPicture): Promise<void> {
  const db = await database();
  if (!db) return;
  try {
    db.transaction(PAGES, "readwrite").objectStore(PAGES).put({ ...picture, key: `${job}\n${picture.sheetId}`, job, at: Date.now() } satisfies Row);
  } catch {
    // Storage full or blocked: the picture is drawn again next time.
  }
}

/** Drops the pictures of Sheets no longer in this job, and of the jobs opened longest ago. */
export async function tidyPictures(job: string, sheetIds: ReadonlySet<string>): Promise<void> {
  const db = await database();
  if (!db) return;
  try {
    const store = db.transaction(PAGES, "readwrite").objectStore(PAGES);
    const newest = new Map<string, number>();
    const keys: { key: string; job: string }[] = [];
    const walk = store.openCursor();
    walk.onsuccess = () => {
      const at = walk.result;
      if (at) {
        const row = at.value as Row;
        if (row.job === job && !sheetIds.has(row.sheetId)) at.delete();
        else {
          keys.push({ key: row.key, job: row.job });
          newest.set(row.job, Math.max(newest.get(row.job) ?? 0, row.at));
        }
        at.continue();
        return;
      }
      if (newest.size <= KEEP_JOBS) return;
      const old = new Set([...newest].filter(([name]) => name !== job).sort((a, b) => b[1] - a[1]).slice(KEEP_JOBS - 1).map(([name]) => name));
      for (const row of keys) if (old.has(row.job)) store.delete(row.key);
    };
  } catch {
    // The next tidy does it.
  }
}

/** Keeps the newest `most` pictures of this job. */
export async function trimPictures(job: string, most: number): Promise<void> {
  const db = await database();
  if (!db) return;
  try {
    const store = db.transaction(PAGES, "readwrite").objectStore(PAGES);
    const count = store.index("job").count(job);
    count.onsuccess = () => {
      if (count.result <= most) return;
      const all = store.index("job").getAll(job);
      all.onsuccess = () => {
        for (const row of (all.result as Row[]).sort((a, b) => b.at - a.at).slice(most)) store.delete(row.key);
      };
    };
  } catch {
    // The next one does it.
  }
}

/** Drops every kept picture. On sign-out: the next person at this computer must not see them. */
export async function forgetPictures(): Promise<void> {
  const db = await database();
  if (!db) return;
  try {
    db.transaction(PAGES, "readwrite").objectStore(PAGES).clear();
  } catch {
    // Storage blocked: nothing was kept.
  }
}
