import { unzlibSync } from "fflate";
import { PDFHexString, PDFName, PDFDict, type PDFDocument, type PDFFont } from "pdf-lib";
import { Emoji, JP } from "./paper-fonts/unicode/coverage.ts";

type Face = "UJ" | "UE";
type TextRun = { face: Face | "latin" | "missing"; text: string };

const sources: Record<Face, () => URL> = {
  UJ: () => new URL("./paper-fonts/unicode/JP.ttf.deflate", import.meta.url),
  UE: () => new URL("./paper-fonts/unicode/Emoji.ttf.deflate", import.meta.url),
};
const ranges = new Map<Face, DataView>();
const bytes = new Map<Face, Promise<Uint8Array>>();
const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

function hasCodePoint(face: Face, code: number): boolean {
  let table = ranges.get(face);
  if (!table) {
    const raw = unzlibSync(Uint8Array.from(atob(face === "UJ" ? JP : Emoji), (ch) => ch.charCodeAt(0)));
    table = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    ranges.set(face, table);
  }
  let low = 0;
  let high = table.byteLength / 8;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (code < table.getUint32(mid * 8)) high = mid;
    else if (code > table.getUint32(mid * 8 + 4)) low = mid + 1;
    else return true;
  }
  return false;
}

function fallbackFace(text: string): Face | "missing" {
  const codes = Array.from(text.replace(/[\ufe0e\ufe0f]/gu, ""), (ch) => ch.codePointAt(0)!);
  const has = (face: Face): boolean => codes.length > 0 && codes.every((code) => hasCodePoint(face, code));
  if (/[\ufe0f\p{Emoji_Presentation}\u20e3]/u.test(text) && has("UE")) return "UE";
  if (has("UJ")) return "UJ";
  return has("UE") ? "UE" : "missing";
}

export function unicodeRuns(text: string, needsFallback: (text: string) => boolean): TextRun[] {
  const runs: TextRun[] = [];
  for (const { segment } of segmenter.segment(text.normalize("NFC"))) {
    const face = needsFallback(segment) ? fallbackFace(segment) : "latin";
    const prev = runs.at(-1);
    if (face !== "missing" && prev?.face === face) prev.text += segment;
    else runs.push({ face, text: segment });
  }
  return runs;
}

export function missingPdfGlyphs(text: string, needsFallback: (text: string) => boolean): string[] {
  if (!needsFallback(text)) return [];
  return [...new Set(unicodeRuns(text, needsFallback).filter((run) => run.face === "missing").map((run) => run.text))];
}

async function fontBytes(face: Face): Promise<Uint8Array> {
  const url = sources[face]();
  if (url.protocol === "file:") {
    const fsModule = "node:fs/promises";
    const { readFile } = await import(/* @vite-ignore */ fsModule) as typeof import("node:fs/promises");
    return unzlibSync(await readFile(url));
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error("Plot can't load the fonts for this PDF. Try issuing it again.");
  return unzlibSync(new Uint8Array(await response.arrayBuffer()));
}

function loadFace(face: Face): Promise<Uint8Array> {
  let result = bytes.get(face);
  if (!result) {
    result = fontBytes(face).catch((error) => {
      bytes.delete(face);
      throw error;
    });
    bytes.set(face, result);
  }
  return result;
}

/** Defer fallback runs until the writer has the PDF's font resources. */
export function unicodeTextOperator(font: string, size: string, text: string): string {
  return `%PlotUnicode /${font} ${size} ${PDFHexString.fromText(text)}`;
}

const MARKER = /^%PlotUnicode \/(\w+) ([\d.]+) <([\dA-F]+)>$/gm;

/** Write font switches inside the original text matrix, so rotation, scale, fill and clipping stay intact. */
export async function writeUnicodeText(
  doc: PDFDocument,
  resources: PDFDict,
  operators: readonly string[],
  needsFallback: (text: string) => boolean,
  escapeLatin: (text: string, font: string) => string,
): Promise<readonly string[]> {
  if (!operators.some((page) => page.includes("\n%PlotUnicode "))) return operators;
  const embedded = new Map<Face, PDFFont>();
  const haloGlyphs = new Map<Face, Set<string>>();
  const { default: fontkit } = await import("@pdf-lib/fontkit");
  doc.registerFontkit(fontkit);
  const getFont = async (face: Face): Promise<PDFFont> => {
    let font = embedded.get(face);
    if (!font) {
      font = await doc.embedFont(await loadFace(face), { subset: true });
      embedded.set(face, font);
      resources.set(PDFName.of(face), font.ref);
    }
    return font;
  };
  const out: string[] = [];
  for (const page of operators) {
    let last = 0;
    const chunks: string[] = [];
    for (const match of page.matchAll(MARKER)) {
      const base = match[1]!;
      const size = match[2]!;
      const text = PDFHexString.of(match[3]!).decodeText();
      const halo = /^H[12]$/.test(base);
      const runs = unicodeRuns(text, needsFallback);
      chunks.push(page.slice(last, match.index));
      if (!halo) {
        const actual = runs.map(({ face, text: part }) => face === "missing" ? "?" : part).join("").replace(/[\t\n\v\f\r\u2028\u2029]+/g, " ");
        chunks.push(`/Span << /ActualText ${PDFHexString.fromText(actual)} >> BDC\n`);
      }
      for (const { face, text: part } of runs) {
        if (face === "latin" || face === "missing") {
          chunks.push(`/${base} ${size} Tf\n(${face === "missing" ? "?" : escapeLatin(part, base)}) Tj\n`);
        } else {
          const font = await getFont(face);
          const encoded = font.encodeText(part);
          if (halo) {
            const glyphs = haloGlyphs.get(face) ?? new Set<string>();
            for (const glyph of encoded.asString().match(/.{4}/g) ?? []) glyphs.add(glyph);
            haloGlyphs.set(face, glyphs);
          }
          chunks.push(`/${face}${halo ? "H" : ""} ${size} Tf\n${encoded} Tj\n`);
        }
      }
      if (!halo) chunks.push("EMC\n");
      last = match.index! + match[0].length;
    }
    out.push(chunks.join("") + page.slice(last));
  }
  if (haloGlyphs.size > 0) {
    await doc.flush();
    for (const [face, glyphs] of haloGlyphs) {
      const silent = doc.context.lookup(embedded.get(face)!.ref, PDFDict).clone();
      silent.set(PDFName.of("ToUnicode"), doc.context.register(doc.context.stream(silentMap([...glyphs]), {})));
      resources.set(PDFName.of(`${face}H`), doc.context.register(silent));
    }
  }
  return out;
}

function silentMap(glyphs: readonly string[]): string {
  const lines = [
    "/CIDInit /ProcSet findresource begin", "12 dict begin", "begincmap",
    "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
    "/CMapName /PlotSilentUnicode def", "/CMapType 2 def",
    "1 begincodespacerange", "<0000> <FFFF>", "endcodespacerange",
  ];
  for (let start = 0; start < glyphs.length; start += 100) {
    const codes = glyphs.slice(start, start + 100);
    lines.push(`${codes.length} beginbfchar`, ...codes.map((code) => `<${code}> <200B>`), "endbfchar");
  }
  return [...lines, "endcmap", "CMapName currentdict /CMap defineresource pop", "end", "end"].join("\n");
}
