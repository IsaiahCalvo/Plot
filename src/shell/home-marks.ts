/**
 * KAL-907 round 4: a person's own marks on documents, kept where Plot keeps
 * its jobs. Plot's jobs live on this device (the local job folder, or this
 * browser's job store on the web), not in an account table, so labels and
 * Last opened are kept on this device beside them, per person: each signed-in
 * account has its own book, and a guest has one too. Nothing here changes a
 * job file, so labelling or opening a job never moves its Last edited.
 *
 * Survey keeps the same marks in document_tags and document_opens (RLS by
 * user); a job shared from Plot into a Survey project keeps its Plot labels
 * here, keyed by the job's path (or remote:<id> for a job on another
 * computer).
 */
import type { LabelBook } from "./home-ledger.ts";

type Store = Pick<Storage, "getItem" | "setItem"> | null | undefined;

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

/** A row's key: its job's path, or remote:<id> for a job saved on another computer. */
export function docKey(plot: { path: string; remote?: { id: string } }): string {
  return plot.remote ? `remote:${plot.remote.id}` : plot.path;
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
