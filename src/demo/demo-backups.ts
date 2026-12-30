import type { PlotDocument } from "../document/model.ts";
import { extractBlobsFromJson, jobText, leaveMissing, packDeduplicatedJson, unpackDeduplicatedJson } from "../document/blob-dedupe.ts";
import type { BigKeeps } from "./demo-idb.ts";

/**
 * The test site's backups: the last few saves of each job, as the server's
 * `.plot-backups` folder. Writing them copies every kept job into browser
 * storage, 17 to 30 ms on a 230-Device job, and it used to run inside each
 * save, so on the click of a Loop drop (BUGHUNT-3, finding 8). Now a save
 * only notes the copy; the write waits for the browser to be idle, and runs
 * at once before anything reads the backups or the page goes away.
 *
 * Large `bytesBase64` floor plans and photos are deduplicated by content hash
 * (into the IndexedDB blob pool when available, or an inline `files` table
 * otherwise) so keeping 3 backups never multiplies PDF storage by 3x.
 */
export type Backups = Record<string, { file: string; savedAt: string; document: PlotDocument }[]>;

type Pending = { readonly path: string; readonly savedAt: string; readonly document: PlotDocument };

export type BackupStorage = Pick<Storage, "getItem" | "setItem" | "removeItem"> &
  Partial<Pick<BigKeeps, "hasBlobPool" | "getBlob" | "putBlobs">>;

export type BackupWriter = {
  /** Notes `document` as the newest backup of `path`; written when idle. */
  keep(path: string, document: PlotDocument, now?: Date): void;
  /** Every job's backups, with any noted ones written first. */
  read(): Backups;
  /** Writes the noted backups now. */
  flush(): void;
  /** Forgets noted backups (a reset clears storage under them). */
  clear(): void;
  /** How many saves wait to be written (tests). */
  readonly waiting: number;
};

type Schedule = (run: () => void) => void;

/** requestIdleCallback where the browser has it, with a 2 s cap; a short timer elsewhere. */
export const whenIdle: Schedule = (run) => {
  const idle = (globalThis as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
  if (typeof idle === "function") idle(run, { timeout: 2000 });
  else setTimeout(run, 250);
};

const backupFile = (savedAt: string): string => `${savedAt.replace(/:/g, "-").replace(".", "-")}.plt`;

export function createBackupWriter(input: { storageKey: () => string; kept: number; schedule?: Schedule; storage?: () => BackupStorage }): BackupWriter {
  const storage = input.storage ?? (() => localStorage);
  const schedule = input.schedule ?? whenIdle;
  let pending: Pending[] = [];
  let scheduled = false;

  const readStored = (): Backups => {
    try {
      const store = storage();
      const raw = store.getItem(input.storageKey());
      if (!raw) return {};
      return unpackDeduplicatedJson<Backups>(raw, store.getBlob ? (id) => store.getBlob!(id) : undefined, leaveMissing);
    } catch {
      return {};
    }
  };

  const writeStored = (all: Backups): void => {
    const store = storage();
    const key = input.storageKey();
    if (store.hasBlobPool && store.putBlobs) {
      const { json, blobs } = extractBlobsFromJson(all, store.getBlob ? (id) => store.getBlob!(id) : undefined);
      store.putBlobs(blobs);
      store.setItem(key, json);
    } else {
      store.setItem(key, packDeduplicatedJson(all));
    }
  };

  /** The stored backups as texts, one for each, and the keep they were read from or written to. */
  let texts: { readonly raw: string | null; readonly of: Map<string, string[]> } | null = null;

  /**
   * Adds the noted backups to the stored ones as text. Reading every backup, putting its plans back in and writing it
   * out again took longer with each job here, for one new backup (KAL-1016). False when these can't go in as text.
   */
  const addTexts = (): boolean => {
    const store = storage();
    if (!store.hasBlobPool || !store.putBlobs) return false;
    const key = input.storageKey();
    const lookup = store.getBlob ? (id: string) => store.getBlob!(id) : undefined;
    const raw = store.getItem(key);
    if (!texts || texts.raw !== raw) {
      const of = new Map<string, string[]>();
      const kept: unknown = raw ? JSON.parse(raw) : {};
      // One packed with its files inside is read the long way, once.
      if (typeof kept !== "object" || kept === null || "__plotDedupe" in kept) return false;
      for (const [path, items] of Object.entries(kept as Backups)) {
        of.set(path, items.map((item) => {
          const { json, blobs } = extractBlobsFromJson(item, lookup);
          store.putBlobs!(blobs);
          return json;
        }));
      }
      texts = { raw, of };
    }
    const { of } = texts;
    for (const { path, savedAt, document } of pending) {
      const { json, blobs } = jobText(document, lookup);
      store.putBlobs(blobs);
      const item = `{"file":${JSON.stringify(backupFile(savedAt))},"savedAt":${JSON.stringify(savedAt)},"document":${json}}`;
      of.set(path, [item, ...(of.get(path) ?? [])].slice(0, input.kept));
    }
    const parts: string[] = [];
    const places: { path: string; at: number; from: number; length: number }[] = [];
    let length = 1;
    for (const [path, items] of of) {
      const name = `${JSON.stringify(path)}:[`;
      let from = length + name.length;
      items.forEach((item, at) => {
        places.push({ path, at, from, length: item.length });
        from += item.length + 1;
      });
      const part = `${name}${items.join(",")}]`;
      parts.push(part);
      length += part.length + 1;
    }
    const next = `{${parts.join(",")}}`;
    // Pieces of the one text the browser keeps anyway, so no backup is held twice.
    for (const place of places) of.get(place.path)![place.at] = next.slice(place.from, place.from + place.length);
    texts = { raw: next, of };
    store.setItem(key, next);
    return true;
  };

  const flush = (): void => {
    scheduled = false;
    if (pending.length === 0) return;
    try {
      if (addTexts()) {
        pending = [];
        return;
      }
    } catch {
      // Not to be read or joined as text: the long way below.
    }
    texts = null;
    const all = readStored();
    for (const { path, savedAt, document } of pending) {
      all[path] = [{ file: backupFile(savedAt), savedAt, document }, ...(all[path] ?? [])].slice(0, input.kept);
    }
    pending = [];
    try {
      writeStored(all);
    } catch {
      // A full browser store keeps the job, not its backups.
      try {
        storage().removeItem(input.storageKey());
      } catch {
        // Nothing more to do.
      }
    }
  };

  return {
    keep(path, document, now = new Date()) {
      pending.push({ path, savedAt: now.toISOString(), document });
      // Only the newest few per job are kept, so a long burst of drops never queues more.
      const mine = pending.filter((item) => item.path === path);
      if (mine.length > input.kept) pending.splice(pending.indexOf(mine[0]!), 1);
      if (scheduled) return;
      scheduled = true;
      schedule(flush);
    },
    read() {
      flush();
      return readStored();
    },
    flush,
    clear() {
      pending = [];
    },
    get waiting() {
      return pending.length;
    },
  };
}
