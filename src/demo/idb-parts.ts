/**
 * A value too big for one IndexedDB write, kept in parts. Chrome refuses a value over about 127 MB ("The serialized keys
 * and/or value are too large", max 133169152 bytes), and Firefox one over 256 MB. A scanned plan set of 100 MB is past
 * the first as base64, and Plot said Saved over a plan that was never written (2026-12-29).
 *
 * The key itself holds `{ parts: n }`, and part i sits at `key~part-i`. A smaller value stays the plain string it was.
 */

/** Characters to a part. A string with any letter past ÿ takes two bytes each, so this stays under Chrome's limit. */
export const PART_CHARS = 48_000_000;

const PART = "~part-";

type Parts = { readonly parts: number };

const isParts = (value: unknown): value is Parts =>
  typeof value === "object" && value !== null && typeof (value as Parts).parts === "number";

export function putWhole(store: IDBObjectStore, key: string, value: string, partChars = PART_CHARS): void {
  if (value.length <= partChars) {
    store.put(value, key);
    return;
  }
  const parts = Math.ceil(value.length / partChars);
  for (let i = 0; i < parts; i += 1) store.put(value.slice(i * partChars, (i + 1) * partChars), `${key}${PART}${i}`);
  store.put({ parts } satisfies Parts, key);
}

/** Takes the key out with the parts it has. */
export function dropWhole(store: IDBObjectStore, key: string, parts = 0): void {
  store.delete(key);
  for (let i = 0; i < parts; i += 1) store.delete(`${key}${PART}${i}`);
}

const join = (parts: number, partAt: (index: number) => unknown): string | null => {
  const out: string[] = [];
  for (let i = 0; i < parts; i += 1) {
    const part = partAt(i);
    if (typeof part !== "string") return null;
    out.push(part);
  }
  return out.join("");
};

/** One key's value, its parts put together; null when it, or a part of it, is not there. */
export async function getWhole(store: IDBObjectStore, key: string, request: <T>(req: IDBRequest<T>) => Promise<T>): Promise<string | null> {
  const value: unknown = await request(store.get(key));
  if (typeof value === "string") return value;
  if (!isParts(value)) return null;
  const parts = await Promise.all(Array.from({ length: value.parts }, (_, i) => request(store.get(`${key}${PART}${i}`) as IDBRequest<unknown>)));
  return join(value.parts, (i) => parts[i]);
}

/** Every value of a store read whole, from its keys and values in the same order, and how many parts each big one has. */
export function wholeValues(keys: readonly unknown[], values: readonly unknown[]): { values: Map<string, string>; parts: Map<string, number> } {
  const at = new Map<unknown, unknown>(keys.map((key, i) => [key, values[i]]));
  const whole = new Map<string, string>();
  const parts = new Map<string, number>();
  for (const [key, value] of at) {
    if (typeof key !== "string") continue;
    if (typeof value === "string") {
      if (!key.includes(PART)) whole.set(key, value);
    } else if (isParts(value)) {
      parts.set(key, value.parts);
      const text = join(value.parts, (i) => at.get(`${key}${PART}${i}`));
      if (text !== null) whole.set(key, text);
    }
  }
  return { values: whole, parts };
}

/** How many parts a value of this length is kept in: 0 when it is kept whole. */
export const partsFor = (length: number, partChars = PART_CHARS): number => (length <= partChars ? 0 : Math.ceil(length / partChars));
