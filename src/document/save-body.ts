/**
 * The body of a save request, as a Blob.
 *
 * Every save posts the whole Project, and an Underlay PDF rides inside it as a
 * megabyte of base64. Handing `fetch` that as one string cost about 30 ms of
 * main thread per save (the encode to UTF-8 and the copy), a dropped frame a
 * moment after every edit (feel audit, finding 14). A Blob is built from parts
 * without copying them, so each big string is encoded once, kept, and spliced
 * in by reference on the next save.
 */

const BIG = 64 * 1024;

let kept = new Map<string, Blob>();

/** What each body was made from: reading a Blob back takes a moment that a closing page does not have. */
const madeFrom = new WeakMap<Blob, unknown>();

/** The value `jsonBody` made this body from, or undefined for any other Blob. */
export function valueOfBody(blob: Blob): unknown {
  return madeFrom.get(blob);
}

export function jsonBody(value: unknown): Blob {
  const blob = blobOf(value);
  madeFrom.set(blob, value);
  return blob;
}

function blobOf(value: unknown): Blob {
  const big: string[] = [];
  const nonce = Math.random().toString(36).slice(2);
  const text = JSON.stringify(value, (_key, item: unknown) => {
    if (typeof item === "string" && item.length >= BIG) {
      big.push(item);
      return `@@${nonce}:${big.length - 1}@@`;
    }
    return item;
  });
  if (big.length === 0) {
    return new Blob([text], { type: "application/json" });
  }
  const next = new Map<string, Blob>();
  const parts: BlobPart[] = [];
  const token = new RegExp(`"@@${nonce}:(\\d+)@@"`, "g");
  let at = 0;
  for (const match of text.matchAll(token)) {
    parts.push(text.slice(at, match.index));
    const raw = big[Number(match[1])]!;
    const blob = next.get(raw) ?? kept.get(raw) ?? new Blob([JSON.stringify(raw)]);
    next.set(raw, blob);
    parts.push(blob);
    at = match.index + match[0].length;
  }
  parts.push(text.slice(at));
  // Only what this save used is kept, so a replaced Underlay is let go.
  kept = next;
  return new Blob(parts, { type: "application/json" });
}
