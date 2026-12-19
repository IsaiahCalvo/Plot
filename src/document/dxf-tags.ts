/**
 * DXF group codes, read from a text DXF: ported from CADCraft v0.6.2
 * `crates/dxf/src/lib.rs` (`parse_ascii`, `unescape_unicode`, `sections`, `records`),
 * MIT OR Apache-2.0 (vendor/cadcraft/README.md). A binary DXF gives the same codes
 * (dxf-binary.ts). A DWG is read first by dwg-read.ts, which hands this its DXF.
 */

import { BINARY_SENTINEL, readBinaryTags } from "./dxf-binary.ts";

export type DxfTag = { readonly code: number; readonly value: string };
export type DxfRecord = { readonly type: string; readonly tags: readonly DxfTag[] };

/** What a text DXF a person can save from any CAD program holds; past this a file is not a floor plan. */
export const DXF_MAX_LINES = 40_000_000;

/** Pieces a DXF plan draws at most: a full architect's floor is 50,000 to 150,000. */
export const DXF_MAX_PIECES = 250_000;

/** Only a caller that skips dwg-read.ts sees this. */
export const DXF_IS_DWG = "That file is a DWG, not a DXF.";

export const DXF_NOT_DXF = "Plot can't read that file as a DXF. Save the floor plan from CAD as DXF and try again.";

const TOO_BIG = "That DXF is too big for Plot to open. Save just the floor plan from CAD and try again.";

/** True when a file name or type says DXF. */
export function isDxfFile(input: { readonly name: string; readonly type?: string }): boolean {
  return /\.dxf$/i.test(input.name.trim()) || /dxf/i.test(input.type ?? "");
}

function startsWithText(bytes: Uint8Array, text: string): boolean {
  if (bytes.length < text.length) return false;
  for (let i = 0; i < text.length; i += 1) if (bytes[i] !== text.charCodeAt(i)) return false;
  return true;
}

/** True when a file name or type says DWG. */
export function isDwgFile(input: { readonly name: string; readonly type?: string }): boolean {
  return /\.dwg$/i.test(input.name.trim()) || /dwg/i.test(input.type ?? "");
}

/** A DWG starts with its version, "AC1015" and the like; an R12 one "AC1009". */
export function looksLikeDwg(bytes: Uint8Array): boolean {
  return bytes.length >= 6 && startsWithText(bytes, "AC") && /^AC[12]\.?\d/.test(String.fromCharCode(...bytes.slice(0, 6)));
}

/** The file's text: UTF-8 (R2007 and later), else the Windows code page older DXF uses. */
function decodeText(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/** `\U+XXXX` escapes pre-R2007 DXF writes for characters outside its code page. */
export function unescapeUnicode(text: string): string {
  if (!text.includes("\\U+")) return text;
  return text.replace(/\\U\+([0-9A-Fa-f]{4})(?:\\U\+([0-9A-Fa-f]{4}))?/g, (whole, hi: string, lo: string | undefined) => {
    const a = parseInt(hi, 16);
    if (lo !== undefined) {
      const b = parseInt(lo, 16);
      if (a >= 0xd800 && a < 0xdc00 && b >= 0xdc00 && b < 0xe000) return String.fromCodePoint(0x10000 + ((a - 0xd800) << 10) + (b - 0xdc00));
      return (a >= 0xd800 && a < 0xe000 ? "" : String.fromCharCode(a)) + (b >= 0xd800 && b < 0xe000 ? "" : String.fromCharCode(b));
    }
    return a >= 0xd800 && a < 0xe000 ? whole : String.fromCharCode(a);
  });
}

/** A string's value as the text reader gives it: text codes keep their spaces and lose \\U+ escapes. */
function textValue(code: number, raw: string): string {
  return (code >= 0 && code <= 9) || (code >= 300 && code <= 309) || code === 1000 ? unescapeUnicode(raw) : raw.trim();
}

/** Every group code of a text or binary DXF, in order, up to EOF. Throws plain words for a file Plot can't read. */
export function readDxfTags(bytes: Uint8Array): DxfTag[] {
  if (looksLikeDwg(bytes)) throw new Error(DXF_IS_DWG);
  if (startsWithText(bytes, BINARY_SENTINEL)) {
    const tags = readBinaryTags(bytes.subarray(BINARY_SENTINEL.length), DXF_MAX_LINES / 2, textValue, TOO_BIG);
    if (tags.length === 0) throw new Error(DXF_NOT_DXF);
    return tags;
  }
  const text = decodeText(bytes);
  const lines = text.split(/\r\n|\n|\r/);
  if (lines.length > DXF_MAX_LINES) throw new Error(TOO_BIG);
  const tags: DxfTag[] = [];
  let i = 0;
  while (i < lines.length) {
    const head = lines[i]!.trim();
    i += 1;
    if (head === "") continue;
    const code = Number(head);
    if (!Number.isInteger(code)) {
      // Not group codes at all: a binary file with another name, or not CAD.
      if (tags.length === 0) throw new Error(DXF_NOT_DXF);
      break;
    }
    if (i >= lines.length) break;
    const raw = lines[i]!;
    i += 1;
    const value = textValue(code, raw);
    tags.push({ code, value });
    if (code === 0 && value.trim() === "EOF") break;
  }
  if (tags.length === 0) throw new Error("That DXF is empty. Save the floor plan from CAD as DXF and try again.");
  return tags;
}

/** `0 SECTION / 2 NAME ... 0 ENDSEC`, by name. */
export function dxfSections(tags: readonly DxfTag[]): Map<string, DxfTag[]> {
  const out = new Map<string, DxfTag[]>();
  let i = 0;
  while (i < tags.length) {
    const tag = tags[i]!;
    if (tag.code === 0 && tag.value.trim() === "SECTION") {
      const name = tags[i + 1]?.code === 2 ? tags[i + 1]!.value.trim().toUpperCase() : "";
      let j = i + 2;
      while (j < tags.length && !(tags[j]!.code === 0 && tags[j]!.value.trim() === "ENDSEC")) j += 1;
      out.set(name, tags.slice(i + 2, j));
      i = j + 1;
    } else {
      i += 1;
    }
  }
  return out;
}

/** A run of tags split at each code 0: the record's type and the tags after it. */
export function dxfRecords(tags: readonly DxfTag[]): DxfRecord[] {
  const out: { type: string; tags: DxfTag[] }[] = [];
  for (const tag of tags) {
    if (tag.code === 0) out.push({ type: tag.value.trim().toUpperCase(), tags: [] });
    else out[out.length - 1]?.tags.push(tag);
  }
  return out;
}

/** Value lookups over one record's tags (CADCraft's `T`). */
export class Tags {
  readonly list: readonly DxfTag[];
  constructor(list: readonly DxfTag[]) {
    this.list = list;
  }
  num(code: number, fallback = 0): number {
    const tag = this.list.find((t) => t.code === code);
    const n = tag ? Number(tag.value) : Number.NaN;
    return Number.isFinite(n) ? n : fallback;
  }
  has(code: number): boolean {
    return this.list.some((t) => t.code === code);
  }
  int(code: number, fallback = 0): number {
    return Math.trunc(this.num(code, fallback));
  }
  str(code: number, fallback = ""): string {
    return this.list.find((t) => t.code === code)?.value ?? fallback;
  }
  all(code: number): number[] {
    return this.list.filter((t) => t.code === code).map((t) => Number(t.value)).map((n) => (Number.isFinite(n) ? n : 0));
  }
  /** Every point of a code pair, such as 10/20 for each vertex. */
  points(code: number): { x: number; y: number }[] {
    const xs = this.all(code);
    const ys = this.all(code + 10);
    return xs.slice(0, ys.length).map((x, i) => ({ x, y: ys[i]! }));
  }
}
