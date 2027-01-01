import type { DxfTag } from "./dxf-tags.ts";

/**
 * Binary DXF as the same group code stream a text DXF gives. Ported from craft-libs
 * `crates/dxf/src/lib.rs` (`parse_binary`, `legacy_binary_layout`, `kind_of`), the
 * DXF reader CADCraft v0.6.2 moved there, MIT (vendor/cadcraft/README.md). Each pair is
 * a group code (2 bytes little-endian from R13 on; 1 byte before, where 255 is followed
 * by a 2-byte code) and a value typed by the code: a zero-ended string, an 8-byte real,
 * a 2-, 4- or 8-byte integer, a 1-byte boolean, or a chunk of bytes behind a length byte.
 */

export const BINARY_SENTINEL = "AutoCAD Binary DXF\r\n\x1a\0";

type Kind = "str" | "real" | "i16" | "i32" | "i64" | "bool" | "hex";

/** The value type for a group code (DXF Reference, "Group Code Value Types"). */
export function kindOf(code: number): Kind {
  if ((code >= 10 && code <= 59) || (code >= 110 && code <= 149) || (code >= 210 && code <= 239) || (code >= 460 && code <= 469) || (code >= 1010 && code <= 1059)) return "real";
  if ((code >= 60 && code <= 79) || (code >= 170 && code <= 179) || (code >= 270 && code <= 289) || (code >= 370 && code <= 389) || (code >= 400 && code <= 409) || (code >= 1060 && code <= 1070)) return "i16";
  if ((code >= 90 && code <= 99) || (code >= 420 && code <= 459) || code === 1071) return "i32";
  if (code >= 160 && code <= 169) return "i64";
  if (code >= 290 && code <= 299) return "bool";
  if ((code >= 310 && code <= 319) || code === 1004) return "hex";
  return "str";
}

/**
 * R13 and later start with a 2-byte code (00 00 for the usual `0 SECTION`); R12 and
 * earlier with a 1-byte 00 and then the string's first letter, or with the 255 escape.
 */
function legacyLayout(b: Uint8Array): boolean {
  if (b.length >= 2 && b[0] === 0) return b[1] !== 0;
  if (b.length >= 3 && b[0] === 255) {
    const code = b[1]! | (b[2]! << 8);
    return code >= 255 && code <= 1071;
  }
  return false;
}

const utf8 = new TextDecoder("utf-8", { fatal: true });
const ansi = new TextDecoder("windows-1252");

/** A string's bytes: UTF-8 (R2007 and later), else the Windows code page older DXF uses. */
function decode(bytes: Uint8Array): string {
  let plain = bytes.length < 256;
  for (let i = 0; plain && i < bytes.length; i += 1) plain = bytes[i]! < 0x80;
  // Most strings are short and plain ASCII: a decoder call (and a throw for code page text) costs far more.
  if (plain) return String.fromCharCode(...bytes);
  try {
    return utf8.decode(bytes);
  } catch {
    return ansi.decode(bytes);
  }
}

const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).toUpperCase().padStart(2, "0"));

/**
 * Every group code of a binary DXF body (the bytes after the sentinel), up to EOF or as
 * far as the file goes: a file cut short keeps the pairs before the cut. `textValue`
 * turns a string's raw text into the value a text DXF would give for that code.
 */
export function readBinaryTags(b: Uint8Array, maxTags: number, textValue: (code: number, raw: string) => string, tooBig = "That DXF is too big for Plot to open."): DxfTag[] {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const legacy = legacyLayout(b);
  const tags: DxfTag[] = [];
  let p = 0;
  const need = (n: number): boolean => p + n <= b.length;
  while (p < b.length) {
    let code: number;
    if (legacy) {
      const first = b[p]!;
      p += 1;
      if (first === 255) {
        if (!need(2)) break;
        code = view.getInt16(p, true);
        p += 2;
      } else code = first;
    } else {
      if (!need(2)) break;
      code = view.getInt16(p, true);
      p += 2;
    }
    let value: string;
    const kind = kindOf(code);
    if (kind === "str") {
      const end = b.indexOf(0, p);
      if (end < 0) break;
      value = textValue(code, decode(b.subarray(p, end)));
      p = end + 1;
    } else if (kind === "real") {
      if (!need(8)) break;
      const v = view.getFloat64(p, true);
      value = String(Number.isFinite(v) ? v : 0);
      p += 8;
    } else if (kind === "i16") {
      if (!need(2)) break;
      value = String(view.getInt16(p, true));
      p += 2;
    } else if (kind === "i32") {
      if (!need(4)) break;
      value = String(view.getInt32(p, true));
      p += 4;
    } else if (kind === "i64") {
      if (!need(8)) break;
      value = String(view.getBigInt64(p, true));
      p += 8;
    } else if (kind === "bool") {
      if (!need(1)) break;
      value = b[p] === 0 ? "0" : "1";
      p += 1;
    } else {
      if (!need(1)) break;
      const n = b[p]!;
      p += 1;
      if (!need(n)) break;
      const parts = new Array<string>(n);
      for (let i = 0; i < n; i += 1) parts[i] = HEX[b[p + i]!]!;
      value = parts.join("");
      p += n;
    }
    tags.push({ code, value });
    if (tags.length > maxTags) throw new Error(tooBig);
    if (code === 0 && value.trim() === "EOF") break;
  }
  return tags;
}
