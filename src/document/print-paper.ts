import { scaleAnnotations } from "./pdf-links.ts";
import { decodePDFRawStream, PDFArray, PDFDocument, PDFName, PDFRawStream, PDFRef, type PDFObject } from "pdf-lib";
import { ARCH_D_HEIGHT_PT, ARCH_D_WIDTH_PT, n, PT_PER_IN } from "./pdf-write.ts";

/**
 * One paper size per set (riser decision 11). Isaiah, 2026-10-04: 11x17
 * (ANSI B) is the layout size. Every Sheet is laid out at Schneider's sizes on
 * 11x17 (`paper-tokens.ts`); Arch D prints the same page scaled up by 24/11.
 *
 * Inside, a Sheet is a 36 x 24 in drawing canvas. On 11x17 it prints at 11/24,
 * centered (`halfSizeTransform`); on Arch D it prints at exactly twice the 11x17
 * page (`archDTransform`, S27), so a standard scale stays standard.
 * A plan's Drawing Scale is stated for the paper it prints on
 * (`printedScaleLabel` in scale.ts): the scale he picks reads true on 11x17,
 * and on Arch D the title block says the true scale of the bigger print.
 */
export type PrintPaper = "arch-d" | "half";

/** A new Project prints on 11x17. */
export const DEFAULT_PRINT_PAPER: PrintPaper = "half";

export const HALF_WIDTH_IN = 17;
export const HALF_HEIGHT_IN = 11;
export const HALF_WIDTH_PT = HALF_WIDTH_IN * PT_PER_IN;
export const HALF_HEIGHT_PT = HALF_HEIGHT_IN * PT_PER_IN;

/** What the dialog and the command line call each size. */
export function printPaperLabel(paper: PrintPaper): string {
  return paper === "half" ? "11x17" : "Arch D";
}

const HALF_NAMES = new Set(["half", "11x17", "17x11", "ansib", "tabloid", "ledger"]);
const ARCH_D_NAMES = new Set(["arch-d", "archd", "full", "24x36", "36x24", "d"]);

/** The paper a name means, or null when it names neither size. */
export function readPrintPaper(value: string): PrintPaper | null {
  const key = value.trim().toLowerCase().replace(/[\s_]+/g, "");
  return HALF_NAMES.has(key) ? "half" : ARCH_D_NAMES.has(key) ? "arch-d" : null;
}

/** "4 Sheets on 11x17", "1 Sheet on Arch D": how the dialog and the status line count a set. */
export function sheetCountOnPaper(count: number, paper: PrintPaper | undefined): string {
  const sheets = `Sheet${count === 1 ? "" : "s"}`;
  return paper === "half" ? `${count} ${sheets} on 11x17` : `${count} ${sheets} on Arch D`;
}

/**
 * How much bigger the page prints on this paper than on 11x17: 1, or exactly 2 on Arch D (Cape May S27,
 * Saddle River S11, Kent Place: the third report). It used to fill Arch D, 24/11 larger, so a plan at
 * 1/8" = 1'-0" on 11x17 printed 1" = 3'-8" on Arch D. Twice the size keeps every standard scale standard:
 * 1/8" on 11x17 is 1/4" on Arch D, as a half-size set and its full-size set read.
 */
export const ARCH_D_FROM_11X17 = 2;

export function paperScaleFrom11x17(paper: PrintPaper | undefined): number {
  return paper === "half" ? 1 : ARCH_D_FROM_11X17;
}

/** Reads a paper size from the dialog or the local API; anything else is 11x17. */
export function parsePrintPaper(value: unknown): PrintPaper {
  return (typeof value === "string" ? readPrintPaper(value) : null) ?? DEFAULT_PRINT_PAPER;
}

/** Uniform scale and offset (points) that fit the Arch D page on 11x17 landscape, centered. */
export function halfSizeTransform(): { readonly scale: number; readonly tx: number; readonly ty: number } {
  const scale = Math.min(HALF_WIDTH_PT / ARCH_D_WIDTH_PT, HALF_HEIGHT_PT / ARCH_D_HEIGHT_PT);
  return {
    scale,
    tx: (HALF_WIDTH_PT - ARCH_D_WIDTH_PT * scale) / 2,
    ty: (HALF_HEIGHT_PT - ARCH_D_HEIGHT_PT * scale) / 2,
  };
}

function latin1(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return out;
}

function ascii(text: string): Uint8Array {
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) bytes[i] = text.charCodeAt(i) & 0xff;
  return bytes;
}

function streamText(doc: PDFDocument, ref: PDFObject | undefined): string {
  const stream = ref instanceof PDFRef ? doc.context.lookup(ref) : ref;
  if (!(stream instanceof PDFRawStream)) return "";
  const filtered = stream.dict.get(PDFName.of("Filter")) !== undefined;
  return latin1(filtered ? decodePDFRawStream(stream).decode() : stream.getContents());
}

/**
 * Uniform scale and offset (points) for Arch D: the 11x17 page at exactly twice its size, 33 x 22 in,
 * centered on the 36 x 24 sheet, so scales stay standard (S27).
 */
export function archDTransform(): { readonly scale: number; readonly tx: number; readonly ty: number } {
  const scale = halfSizeTransform().scale * ARCH_D_FROM_11X17;
  return { scale, tx: (ARCH_D_WIDTH_PT - ARCH_D_WIDTH_PT * scale) / 2, ty: (ARCH_D_HEIGHT_PT - ARCH_D_HEIGHT_PT * scale) / 2 };
}

/**
 * The Issue PDF at half size: one transform per page at write time, so no
 * drawer changes. Each page's content is wrapped in `q s 0 0 s tx ty cm … Q`
 * and kept as a single uncompressed stream, so `inspectIssuePdf` still reads
 * its words; the MediaBox becomes 11x17 landscape.
 */
export async function toHalfSize(bytes: Uint8Array): Promise<Uint8Array> {
  return transformPages(bytes, halfSizeTransform(), HALF_WIDTH_PT, HALF_HEIGHT_PT);
}

/** The Issue PDF on Arch D: the 11x17 page at twice its size, centered (S27). */
export async function toArchD(bytes: Uint8Array): Promise<Uint8Array> {
  return transformPages(bytes, archDTransform(), ARCH_D_WIDTH_PT, ARCH_D_HEIGHT_PT);
}

async function transformPages(bytes: Uint8Array, at: { scale: number; tx: number; ty: number }, widthPt: number, heightPt: number): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const { scale, tx, ty } = at;
  const s = Number(scale.toFixed(6)).toString();
  const head = `q ${s} 0 0 ${s} ${n(tx)} ${n(ty)} cm\n`;
  for (const page of doc.getPages()) {
    const contents = page.node.get(PDFName.of("Contents"));
    const resolved = contents instanceof PDFRef ? doc.context.lookup(contents) : contents;
    const parts = resolved instanceof PDFArray ? resolved.asArray().map((item) => streamText(doc, item)) : [streamText(doc, contents)];
    const body = `${head}${parts.join("\n")}\nQ\n`;
    const stream = doc.context.stream(ascii(body), {});
    // Reuse the old stream's object number so the file does not carry the page twice.
    const refs = resolved instanceof PDFArray ? resolved.asArray().filter((item): item is PDFRef => item instanceof PDFRef) : [];
    if (contents instanceof PDFRef && !(resolved instanceof PDFArray)) doc.context.assign(contents, stream);
    else {
      page.node.set(PDFName.of("Contents"), doc.context.register(stream));
      for (const ref of refs) doc.context.delete(ref);
    }
    page.setMediaBox(0, 0, widthPt, heightPt);
    if (page.node.get(PDFName.of("CropBox"))) page.node.delete(PDFName.of("CropBox"));
  }
  scaleAnnotations(doc, at);
  return doc.save({ useObjectStreams: false, addDefaultPage: false });
}

/** The set on the paper he picked: 11x17, or Arch D at twice 11x17. */
export function onPaper(bytes: Uint8Array, paper: PrintPaper | undefined): Promise<Uint8Array> {
  return paper === "half" ? toHalfSize(bytes) : toArchD(bytes);
}
