/**
 * KAL-907: a person's own marks on documents (labels and Last opened).
 *
 * Signed in, they live in the Kal Voe account, as Survey's document_tags and
 * document_opens do (plot.job_labels / plot.job_opens, home-marks-account.ts),
 * so they follow the person to every device; the book kept here for that
 * account is only its offline copy. Signed out, this device's guest book is
 * the store, as before. Nothing here changes a job file, so labelling or
 * opening a job never moves its Last edited.
 *
 * A mark's key is the job's own id (the Plot Project id kept in the .plt,
 * which is also plot.jobs.id once shared), the same on every device and for
 * a job on another computer. Only a job whose file does not open (no id can
 * be read) falls back to its path, and that mark stays on this device.
 */
import type { LabelBook } from "./home-ledger.ts";

export type Store = Pick<Storage, "getItem" | "setItem"> | null | undefined;

export const LABELS_KEY = "plot.home.labels.v1";
export const OPENED_KEY = "plot.home.opened.v1";

function storage(): Store {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** Whose book: the signed-in account's id or email, else this device's guest. */
export function markOwner(profile: { userId?: string | null; email?: string | null } | null | undefined): string {
  return profile?.userId || profile?.email || "guest";
}

/** A row's key, for picking rows: its job's path, or remote:<id> for a job saved on another computer. */
export function docKey(plot: { path: string; remote?: { id: string } }): string {
  return plot.remote ? `remote:${plot.remote.id}` : plot.path;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** True for a key that names a job by its own id, so it can be kept in the account. */
export function isJobKey(key: string): boolean {
  return UUID.test(key);
}

/**
 * A mark's key: the job's own id, lower case (the same on every device, and the
 * id of its plot.jobs row once shared). A job whose file does not open has no
 * id to read, so it keys by its path and its marks stay on this device.
 */
export function markKey(plot: { path: string; remote?: { id: string }; share?: { projectId?: string | null } | null }): string {
  const id = plot.remote?.id ?? plot.share?.projectId ?? "";
  return isJobKey(id) ? id.toLowerCase() : plot.path;
}

/**
 * The marks saved before keys were job ids (KAL-907 round 4: the path, or
 * remote:<id>) move to the job's id, in every person's book on this device.
 * Run when the job list is known; a job with no id keeps its path key.
 */
export function migrateMarkKeys(plots: readonly Parameters<typeof markKey>[0][], store: Store = storage()): boolean {
  const moves = new Map<string, string>();
  for (const plot of plots) {
    const to = markKey(plot);
    const from = docKey(plot);
    if (from !== to && from) moves.set(from, to);
  }
  if (!moves.size) return false;
  let any = false;
  for (const name of [LABELS_KEY, OPENED_KEY]) {
    const all = readAll<unknown>(name, store);
    let changed = false;
    for (const book of Object.values(all)) {
      if (!book || typeof book !== "object") continue;
      for (const [from, to] of moves) {
        if (!(from in book)) continue;
        const old = book[from];
        const have = book[to];
        if (name === LABELS_KEY) {
          const merged = [...(Array.isArray(have) ? have as string[] : [])];
          for (const label of Array.isArray(old) ? old as unknown[] : []) {
            if (typeof label === "string" && !merged.some((one) => one.toLowerCase() === label.toLowerCase())) merged.push(label);
          }
          book[to] = merged;
        } else if (typeof old === "string" && (typeof have !== "string" || old > have)) {
          book[to] = old;
        }
        delete book[from];
        changed = true;
      }
    }
    if (changed) any = writeAll(name, all, store) || any;
  }
  return any;
}

function readAll<T>(key: string, store: Store): Record<string, Record<string, T>> {
  try {
    const raw: unknown = JSON.parse(store?.getItem(key) ?? "{}");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, Record<string, T>> : {};
  } catch {
    return {};
  }
}

function writeAll(key: string, value: unknown, store: Store): boolean {
  try {
    store?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readLabelBook(owner: string, store: Store = storage()): LabelBook {
  const book = readAll<unknown>(LABELS_KEY, store)[owner] ?? {};
  const out: LabelBook = {};
  for (const [key, labels] of Object.entries(book)) {
    if (Array.isArray(labels)) {
      const clean = labels.filter((label): label is string => typeof label === "string" && label.trim() !== "");
      if (clean.length) out[key] = clean;
    }
  }
  return out;
}

/** False when this browser keeps no storage (the labels hold for this visit only). */
export function writeLabelBook(owner: string, book: LabelBook, store: Store = storage()): boolean {
  const all = readAll<unknown>(LABELS_KEY, store);
  return writeAll(LABELS_KEY, { ...all, [owner]: book }, store);
}

export function readOpened(owner: string, store: Store = storage()): Record<string, string> {
  const book = readAll<unknown>(OPENED_KEY, store)[owner] ?? {};
  const out: Record<string, string> = {};
  for (const [key, at] of Object.entries(book)) if (typeof at === "string" && Number.isFinite(Date.parse(at))) out[key] = at;
  return out;
}

/** Written when a document is opened. */
export function markOpened(owner: string, key: string, at = new Date().toISOString(), store: Store = storage()): void {
  const all = readAll<unknown>(OPENED_KEY, store);
  writeAll(OPENED_KEY, { ...all, [owner]: { ...(all[owner] ?? {}), [key]: at } }, store);
}

/** Replace one person's whole Last opened book (the account's copy on this device). */
export function writeOpened(owner: string, opened: Record<string, string>, store: Store = storage()): boolean {
  const all = readAll<unknown>(OPENED_KEY, store);
  return writeAll(OPENED_KEY, { ...all, [owner]: opened }, store);
}

/** A job renamed or moved: its labels and Last opened follow it. */
export function moveMarks(from: string, to: string, store: Store = storage()): void {
  if (from === to) return;
  for (const name of [LABELS_KEY, OPENED_KEY]) {
    const all = readAll<unknown>(name, store);
    let changed = false;
    for (const book of Object.values(all)) {
      if (book && typeof book === "object" && from in book) {
        book[to] = book[from];
        delete book[from];
        changed = true;
      }
    }
    if (changed) writeAll(name, all, store);
  }
}
