/**
 * Content-addressed deduplication for large base64 payloads (`bytesBase64`) in
 * browser storage (IndexedDB and localStorage fallback).
 *
 * A job with a 5 MB floor plan PDF placed on 3 Sheets plus 3 backups used to
 * serialize that base64 string 12 times (~60 MB) on every save and backup.
 * Extracting each large `bytesBase64` by content hash stores it once in a
 * shared blob pool (IndexedDB `"blobs"` store) or an inline `files` table, so
 * autosaving edits writes only the small JSON metadata and never rewrites
 * unchanged PDFs or images.
 */

export const BLOB_REF_PREFIX = "plot-blob:";
export const BLOB_MIN_LENGTH = 1024;
const DEDUPE_VERSION = 1 as const;

/** Bounded cache from string value to content hash so unchanged multi-MB strings hash in O(1). */
const HASH_CACHE_MAX = 64;
const hashCache = new Map<string, string>();

/** Deterministic dual-32-bit FNV-1a fingerprint with byte length. */
export function contentHashForBlob(value: string): string {
  const hit = hashCache.get(value);
  if (hit !== undefined) {
    // Refresh LRU order.
    hashCache.delete(value);
    hashCache.set(value, hit);
    return hit;
  }
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b1;
  for (let i = 0; i < value.length; i += 1) {
    const c = value.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const id = `b-${value.length.toString(36)}-${(h1 >>> 0).toString(36)}-${(h2 >>> 0).toString(36)}`;
  if (hashCache.size >= HASH_CACHE_MAX) {
    const oldest = hashCache.keys().next().value;
    if (oldest !== undefined) hashCache.delete(oldest);
  }
  hashCache.set(value, id);
  return id;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Pick a collision-free id for `value` against `blobs` and an optional external store lookup. */
function allocateId(
  value: string,
  blobs: Map<string, string>,
  existingLookup?: (id: string) => string | undefined,
): string {
  const base = contentHashForBlob(value);
  for (let suffix = 0; ; suffix += 1) {
    const id = suffix === 0 ? base : `${base}-${suffix}`;
    const inCurrent = blobs.get(id);
    if (inCurrent === value) return id;
    if (inCurrent !== undefined) continue;
    const inExisting = existingLookup?.(id);
    if (inExisting === undefined || inExisting === value) {
      blobs.set(id, value);
      return id;
    }
  }
}

export type ExtractedJson = {
  /** Serialized JSON with large `bytesBase64` fields replaced by `plot-blob:<id>`. */
  readonly json: string;
  /** Unique content-addressed blobs referenced in `json`. */
  readonly blobs: Map<string, string>;
};

/**
 * Serialize `value` into JSON, pulling every large `bytesBase64` string out
 * into `blobs` keyed by its content hash. Unchanged strings reuse their hash
 * in O(1) without copying the multi-MB payload.
 */
export function extractBlobsFromJson(
  value: unknown,
  existingLookup?: (id: string) => string | undefined,
): ExtractedJson {
  const blobs = new Map<string, string>();
  const json = JSON.stringify(value, (key, item: unknown) => {
    if (key !== "bytesBase64" || typeof item !== "string" || item.length < BLOB_MIN_LENGTH) {
      return item;
    }
    const id = allocateId(item, blobs, existingLookup);
    return `${BLOB_REF_PREFIX}${id}`;
  });
  return { json, blobs };
}

/**
 * Each job's text as it was last written out. Every save writes all the jobs under one key, and each of them was turned
 * into text again for a change in one: 150 ms for every edit with 20 jobs, seconds with hundreds (KAL-1016). A job is
 * never changed in place, a save makes a new one, so an old one's text holds. Its files come with it: they must still
 * go to the pool with every write, for a pool that dropped them since.
 */
const jobTexts = new WeakMap<object, ExtractedJson>();

export function jobText(job: unknown, existingLookup?: (id: string) => string | undefined): ExtractedJson {
  if (typeof job !== "object" || job === null) return { json: JSON.stringify(job) ?? "null", blobs: new Map() };
  const known = jobTexts.get(job);
  if (known) return known;
  const made = extractBlobsFromJson(job, existingLookup);
  jobTexts.set(job, made);
  return made;
}

export const hasJobText = (job: object): boolean => jobTexts.has(job);

/** `extractBlobsFromJson` of a whole store of jobs, from the texts of the ones that are as they were. */
export function extractBlobsFromJobs(jobs: Readonly<Record<string, unknown>>, existingLookup?: (id: string) => string | undefined): ExtractedJson {
  const blobs = new Map<string, string>();
  const parts: string[] = [];
  const places: { job: object; from: number; made: ExtractedJson }[] = [];
  let length = 1;
  for (const [path, job] of Object.entries(jobs)) {
    if (job === undefined) continue;
    const made = jobText(job, existingLookup);
    for (const [id, data] of made.blobs) blobs.set(id, data);
    const name = `${JSON.stringify(path)}:`;
    parts.push(name + made.json);
    if (typeof job === "object" && job !== null) places.push({ job, from: length + name.length, made });
    length += name.length + made.json.length + 1;
  }
  const json = `{${parts.join(",")}}`;
  // Each text is now a piece of the whole one, which the browser keeps anyway, so no job is held as text twice.
  for (const { job, from, made } of places) jobTexts.set(job, { json: json.slice(from, from + made.json.length), blobs: made.blobs });
  return { json, blobs };
}

/**
 * Pack `value` into a self-contained JSON string with inline content-addressed
 * deduplication (used when no external IndexedDB blob store is available).
 * Small payloads with no large `bytesBase64` strings serialize as plain JSON.
 */
export function packDeduplicatedJson(value: unknown): string {
  const { json, blobs } = extractBlobsFromJson(value);
  if (blobs.size === 0) return json;
  const files: Record<string, string> = {};
  for (const [id, data] of blobs) files[id] = data;
  return `{"__plotDedupe":${DEDUPE_VERSION},"files":${JSON.stringify(files)},"data":${json}}`;
}

/** For `hydrateBlobs`: a file that isn't there leaves its token, so the one job that needs it is told apart (`missingBlob`). */
export const leaveMissing = (): void => undefined;

/** Restore every `plot-blob:<id>` token in `root` from `resolve`, sharing one string per blob. A missing one throws, or goes to `onMissing`. */
export function hydrateBlobs(root: unknown, resolve: (id: string) => string | undefined, onMissing?: (id: string) => void): void {
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i += 1) walk(value[i]);
      return;
    }
    if (!isRecord(value)) return;
    for (const key of Object.keys(value)) {
      const item = value[key];
      if (key === "bytesBase64" && typeof item === "string" && item.startsWith(BLOB_REF_PREFIX)) {
        const id = item.slice(BLOB_REF_PREFIX.length);
        const bytes = resolve(id);
        if (typeof bytes !== "string") {
          if (onMissing) {
            onMissing(id);
            continue;
          }
          throw new Error(`Missing stored plan blob: ${id}`);
        }
        value[key] = bytes;
      } else if (typeof item === "object" && item !== null) {
        walk(item);
      }
    }
  };
  walk(root);
}

/** The file a job names that this browser doesn't hold, or null. */
export function missingBlob(document: unknown): string | null {
  let missing: string | null = null;
  hydrateBlobs(document, () => undefined, (id) => { missing ??= id; });
  return missing;
}

/**
 * Unpack JSON written by `packDeduplicatedJson`, `extractBlobsFromJson`, or
 * legacy plain `JSON.stringify`.
 */
export function unpackDeduplicatedJson<T = unknown>(
  raw: string,
  externalLookup?: (id: string) => string | undefined,
  onMissing?: (id: string) => void,
): T {
  const parsed: unknown = JSON.parse(raw);
  if (isRecord(parsed) && parsed.__plotDedupe === DEDUPE_VERSION && isRecord(parsed.files) && "data" in parsed) {
    const files = parsed.files;
    const data = parsed.data;
    hydrateBlobs(data, (id) => {
      const inline = files[id];
      return typeof inline === "string" ? inline : externalLookup?.(id);
    }, onMissing);
    return data as T;
  }
  if (externalLookup && raw.includes(BLOB_REF_PREFIX)) {
    hydrateBlobs(parsed, externalLookup, onMissing);
  }
  return parsed as T;
}

const BLOB_REF_SCAN = /"plot-blob:([a-z0-9-]+)"/g;

/** Collect every `plot-blob:<id>` referenced in one or more serialized JSON strings. */
export function collectReferencedBlobIds(...serialized: readonly (string | null | undefined)[]): Set<string> {
  const ids = new Set<string>();
  for (const text of serialized) {
    if (!text || !text.includes(BLOB_REF_PREFIX)) continue;
    BLOB_REF_SCAN.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = BLOB_REF_SCAN.exec(text)) !== null) {
      ids.add(match[1]!);
    }
  }
  return ids;
}
