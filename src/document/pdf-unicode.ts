import { unzlibSync } from "fflate";
import { PDFHexString, PDFName, PDFDict, type PDFDocument, type PDFFont } from "pdf-lib";
import { PAPER_FONTS } from "./paper-fonts/types.ts";
import { Arabic, CJK, Devanagari, Emoji, Hebrew, JP, Latin, Math as Maths, Sans, Symbols, Symbols2, Thai } from "./paper-fonts/unicode/coverage.ts";

type Face = "UP" | "UB" | "UI" | "UK" | "UJ" | "UL" | "US" | "UR" | "UM" | "UH" | "UT" | "UA" | "UD" | "UC" | "UE";
type TextRun = { face: Face | "latin" | "missing"; text: string };

/**
 * The faces in the order a letter looks for one. UP is Liberation Sans, Arial's metric twin: accented Latin, Greek and
 * Cyrillic print as wide as the desk sets them. Each file is read only when a PDF needs it.
 * "../document/" and not "./": the bundled `plot` command sits in src/.plot-cli/ (bin/cli-bundle.mjs).
 */
const FACES: Record<Face, { coverage: string; url: () => URL; shaped?: true }> = {
  UP: { coverage: Sans, url: () => new URL("../document/paper-fonts/unicode/Sans.ttf.deflate", import.meta.url) },
  UJ: { coverage: JP, url: () => new URL("../document/paper-fonts/unicode/JP.ttf.deflate", import.meta.url) },
  UL: { coverage: Latin, url: () => new URL("../document/paper-fonts/unicode/Latin.ttf.deflate", import.meta.url) },
  US: { coverage: Symbols2, url: () => new URL("../document/paper-fonts/unicode/Symbols2.ttf.deflate", import.meta.url) },
  UR: { coverage: Symbols, url: () => new URL("../document/paper-fonts/unicode/Symbols.ttf.deflate", import.meta.url) },
  UM: { coverage: Maths, url: () => new URL("../document/paper-fonts/unicode/Math.ttf.deflate", import.meta.url) },
  UH: { coverage: Hebrew, url: () => new URL("../document/paper-fonts/unicode/Hebrew.ttf.deflate", import.meta.url), shaped: true },
  UT: { coverage: Thai, url: () => new URL("../document/paper-fonts/unicode/Thai.ttf.deflate", import.meta.url), shaped: true },
  UA: { coverage: Arabic, url: () => new URL("../document/paper-fonts/unicode/Arabic.ttf.deflate", import.meta.url), shaped: true },
  UD: { coverage: Devanagari, url: () => new URL("../document/paper-fonts/unicode/Devanagari.ttf.deflate", import.meta.url), shaped: true },
  UC: { coverage: CJK, url: () => new URL("../document/paper-fonts/unicode/CJK.ttf.deflate", import.meta.url) },
  UE: { coverage: Emoji, url: () => new URL("../document/paper-fonts/unicode/Emoji.ttf.deflate", import.meta.url) },
  // UP's bold, italic and bold italic, with the same letters: only a run in such a page font takes them.
  UB: { coverage: Sans, url: () => new URL("../document/paper-fonts/unicode/SansBold.ttf.deflate", import.meta.url) },
  UI: { coverage: Sans, url: () => new URL("../document/paper-fonts/unicode/SansItalic.ttf.deflate", import.meta.url) },
  UK: { coverage: Sans, url: () => new URL("../document/paper-fonts/unicode/SansBoldItalic.ttf.deflate", import.meta.url) },
};
const FACE_ORDER = (Object.keys(FACES) as Face[]).filter((face) => !["UB", "UI", "UK"].includes(face));
const cutsOf = (cut: string): string[] => PAPER_FONTS.flatMap((font, index) => font.includes(cut) ? [`PF${index}`, `PH${index}`] : []);
/** F2, its halo, Times-Bold, and the bold faces of a generated typical or an italic box. */
const BOLD_FONTS = new Set(["F2", "H2", "F4", ...cutsOf("bold")]);
const ITALIC_FONTS = new Set(["F5", ...cutsOf("italic")]);
const sansFor = (base: string): Face => ITALIC_FONTS.has(base) ? (BOLD_FONTS.has(base) ? "UK" : "UI") : BOLD_FONTS.has(base) ? "UB" : "UP";
/** A script read from the right: its own face sets it right to left. */
const RIGHT_TO_LEFT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
/** Han, kana and Hangul, which one line takes from one face. */
const EAST_ASIAN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
/** Marks that say which way words run or where a line may break: they draw nothing. */
const UNSEEN = /^[\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]+$/;
const ranges = new Map<Face, DataView>();
const bytes = new Map<Face, Promise<Uint8Array>>();
const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

function hasCodePoint(face: Face, code: number): boolean {
  let table = ranges.get(face);
  if (!table) {
    const raw = unzlibSync(Uint8Array.from(atob(FACES[face].coverage), (ch) => ch.charCodeAt(0)));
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

function fallbackFace(text: string, order: readonly Face[]): Face | "missing" {
  const codes = Array.from(text.replace(/[\ufe0e\ufe0f]/gu, ""), (ch) => ch.codePointAt(0)!);
  const has = (face: Face): boolean => codes.length > 0 && codes.every((code) => hasCodePoint(face, code));
  if (/[\ufe0f\p{Emoji_Presentation}\u20e3]/u.test(text) && has("UE")) return "UE";
  // Noto Sans JP sets ≤ in a full square, twice as wide as on screen, and its file is a hundred times the size.
  if (/^[\u2200-\u22ff]$/u.test(text) && has("UM")) return "UM";
  return order.find(has) ?? "missing";
}

/**
 * The text as the faces draw it. Thai SARA AM after a tone mark is a small circle over the letter, under the tone, then
 * the vowel: browsers take it apart that way, the PDF's font reader does not, and it printed the circle over the tone.
 */
const spelled = (text: string): string => text.normalize("NFC").replace(/([\u0e48-\u0e4b])\u0e33/g, "\u0e4d$1\u0e32");

const segments = (text: string): string[] => Array.from(segmenter.segment(spelled(text)), ({ segment }) => segment);

/** Noto Sans JP lacks many Chinese and all Korean letters: a line with one of those takes them all from Droid Sans Fallback. */
function faceOrder(parts: readonly string[]): readonly Face[] {
  const short = parts.some((part) => EAST_ASIAN.test(part) && !hasCodePoint("UJ", part.codePointAt(0)!));
  return short ? ["UC", ...FACE_ORDER.filter((face) => face !== "UC")] : FACE_ORDER;
}

export function unicodeRuns(text: string, needsFallback: (text: string) => boolean): TextRun[] {
  const parts = segments(text);
  return runsOf(parts, faceOrder(parts), needsFallback);
}

function runsOf(parts: readonly string[], order: readonly Face[], needsFallback: (text: string) => boolean): TextRun[] {
  const runs: TextRun[] = [];
  for (const segment of parts) {
    if (UNSEEN.test(segment)) continue;
    const face = needsFallback(segment) ? fallbackFace(segment, order) : "latin";
    const prev = runs.at(-1);
    if (face !== "missing" && prev?.face === face) prev.text += segment;
    else runs.push({ face, text: segment });
  }
  return runs;
}

type Bidi = ReturnType<typeof import("bidi-js").default>;

/**
 * The runs in the order the page draws them, left to right. Arabic and Hebrew read from the right, so their words swap
 * places while a number or a Latin name among them does not (the Unicode rule, by bidi-js, MIT). A line starts from the
 * left, as the desk's does.
 */
export function drawnRuns(text: string, needsFallback: (text: string) => boolean, bidi: Bidi): TextRun[] {
  const whole = spelled(text);
  const { levels } = bidi.getEmbeddingLevels(whole, "ltr");
  const parts = segments(whole);
  const order = faceOrder(parts);
  const stretches: { level: number; parts: string[] }[] = [];
  let at = 0;
  for (const part of parts) {
    const level = levels[at]!;
    const last = stretches.at(-1);
    if (last?.level === level) last.parts.push(part);
    else stretches.push({ level, parts: [part] });
    at += part.length;
  }
  for (let level = Math.max(0, ...stretches.map((stretch) => stretch.level)); level > 0; level--) {
    for (let start = 0; start < stretches.length; start++) {
      let end = start;
      while (end < stretches.length && stretches[end]!.level >= level) end++;
      if (end > start) stretches.splice(start, end - start, ...stretches.slice(start, end).reverse());
      start = end;
    }
  }
  return stretches.flatMap((stretch) => {
    const runs = runsOf(stretch.parts, order, needsFallback);
    if (stretch.level % 2 === 0) return runs;
    // The Arabic and Hebrew faces turn their own letters round; any other sign among them is turned here, and "(" faces the other way.
    return runs.reverse().map((run) => run.face === "UA" || run.face === "UH"
      ? run
      : { face: run.face, text: segments(run.text).reverse().map((part) => bidi.getMirroredCharacter(part) ?? part).join("") });
  });
}

export function missingPdfGlyphs(text: string, needsFallback: (text: string) => boolean): string[] {
  if (!needsFallback(text)) return [];
  return [...new Set(unicodeRuns(text, needsFallback).filter((run) => run.face === "missing").map((run) => run.text))];
}

async function fontBytes(face: Face): Promise<Uint8Array> {
  const url = FACES[face].url();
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

type Shaper = {
  readonly unitsPerEm: number;
  layout(text: string): { glyphs: readonly { advanceWidth: number }[]; positions: readonly { xAdvance: number; xOffset: number; yOffset: number }[] };
};

/**
 * A shaped run with every mark where its face puts it: the dots of an Arabic letter, a vowel point or a tone mark is a
 * glyph of its own, moved over the letter. pdf-lib writes the glyphs one after another, which left the dots beside it.
 */
function placedGlyphs(font: PDFFont, text: string, encoded: PDFHexString, size: number): string {
  const shaper = (font as unknown as { embedder: { font: Shaper } }).embedder.font;
  const { glyphs, positions } = shaper.layout(text);
  const codes = encoded.asString().match(/.{4}/g) ?? [];
  if (codes.length !== glyphs.length) return `${encoded} Tj\n`;
  const em = (units: number): number => Math.round((units / shaper.unitsPerEm) * 1000);
  const out: string[] = [];
  let line = "";
  let rise = 0;
  let owed = 0;
  const flush = (): void => {
    if (line) out.push(`[${line}] TJ\n`);
    line = "";
  };
  codes.forEach((code, index) => {
    const at = positions[index]!;
    const up = em(at.yOffset);
    if (up !== rise) {
      flush();
      out.push(`${+((up / 1000) * size).toFixed(3)} Ts\n`);
      rise = up;
    }
    const back = owed - em(at.xOffset);
    line += `${back ? `${back} ` : ""}<${code}>`;
    // What the glyph's own width moved the pen past where the next one starts.
    owed = em(at.xOffset) + em(glyphs[index]!.advanceWidth) - em(at.xAdvance);
  });
  if (owed) line += ` ${owed}`;
  flush();
  if (rise) out.push("0 Ts\n");
  return out.join("");
}

/** The faces a PDF has taken in so far, each embedded the first time a word needs it. */
async function facesOf(doc: PDFDocument): Promise<{ embedded: Map<Face, PDFFont>; getFont: (face: Face) => Promise<PDFFont> }> {
  const embedded = new Map<Face, PDFFont>();
  const { default: fontkit } = await import("@pdf-lib/fontkit");
  doc.registerFontkit(fontkit);
  return {
    embedded,
    async getFont(face) {
      let font = embedded.get(face);
      if (!font) {
        // fontkit's Indic shaper is built on a runtime it does not carry: without it the first Hindi word stops the PDF.
        if (FACES[face].shaped) await import("regenerator-runtime/runtime.js");
        font = await doc.embedFont(await loadFace(face), { subset: true });
        embedded.set(face, font);
      }
      return font;
    },
  };
}

/** One stretch of a line in one face. `font` is empty where the page's own font has the letters. */
export type WordRun = { text: string; font?: PDFFont; ink?: (size: number) => string };

/** For pages pdf-lib draws (a Visio plan): each line as the runs to draw, left to right. Faces are read only for `texts` that need one. */
export async function unicodeWords(doc: PDFDocument, texts: readonly string[], needsFallback: (text: string) => boolean): Promise<(line: string) => WordRun[]> {
  const short = texts.filter(needsFallback);
  if (short.length === 0) return (line) => [{ text: line }];
  const bidi = short.some((text) => RIGHT_TO_LEFT.test(text)) ? (await import("bidi-js")).default() : null;
  const { embedded, getFont } = await facesOf(doc);
  const drawn = (line: string): TextRun[] => bidi && RIGHT_TO_LEFT.test(line) ? drawnRuns(line, needsFallback, bidi) : unicodeRuns(line, needsFallback);
  // A line broken off a text can take its letters from another face than the whole: ready the face of each letter too.
  const needed = new Set(short.flatMap((text) => [...drawn(text), ...segments(text).flatMap((part) => unicodeRuns(part, needsFallback))]).map((run) => run.face));
  for (const face of needed) if (face !== "latin" && face !== "missing") await getFont(face);
  return (line) => needsFallback(line) ? drawn(line).map(({ face, text }) => {
    const font = face === "latin" || face === "missing" ? undefined : embedded.get(face);
    // A letter no face has prints as a question mark, so nobody reads the words as whole.
    if (!font) return { text: face === "latin" ? text : "?" };
    return { text, font, ink: (size) => FACES[face as Face].shaped ? placedGlyphs(font, text, font.encodeText(text), size) : `${font.encodeText(text)} Tj\n` };
  }) : [{ text: line }];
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
  const haloGlyphs = new Map<Face, Set<string>>();
  const bidi = operators.some((page) => Array.from(page.matchAll(MARKER)).some((match) => RIGHT_TO_LEFT.test(PDFHexString.of(match[3]!).decodeText())))
    ? (await import("bidi-js")).default()
    : null;
  const { embedded, getFont: embedFace } = await facesOf(doc);
  const getFont = async (face: Face): Promise<PDFFont> => {
    const font = await embedFace(face);
    resources.set(PDFName.of(face), font.ref);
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
      const halo = /^(H[12]|PH\d+)$/.test(base);
      const runs = unicodeRuns(text, needsFallback);
      chunks.push(page.slice(last, match.index));
      if (!halo) {
        const actual = runs.map(({ face, text: part }) => face === "missing" ? "?" : part).join("").replace(/[\t\n\v\f\r\u2028\u2029]+/g, " ");
        chunks.push(`/Span << /ActualText ${PDFHexString.fromText(actual)} >> BDC\n`);
      }
      for (const { face: found, text: part } of bidi && RIGHT_TO_LEFT.test(text) ? drawnRuns(text, needsFallback, bidi) : runs) {
        const face = found === "UP" ? sansFor(base) : found;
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
          chunks.push(`/${face}${halo ? "H" : ""} ${size} Tf\n${FACES[face].shaped ? placedGlyphs(font, part, encoded, Number(size)) : `${encoded} Tj\n`}`);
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
