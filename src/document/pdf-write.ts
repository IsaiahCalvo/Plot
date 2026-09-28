import { unzlibSync, zlibSync } from "fflate";
import { haloWidthPt } from "./halo.ts";
import { STRIP_HEIGHT_IN, STRIP_INSET_Y_IN, STRIP_RIGHT_IN } from "../sheet/title-block-layout.ts";

export const PT_PER_IN = 72;
export const ARCH_D_WIDTH_IN = 36;
export const ARCH_D_HEIGHT_IN = 24;
export const ARCH_D_WIDTH_PT = ARCH_D_WIDTH_IN * PT_PER_IN;
export const ARCH_D_HEIGHT_PT = ARCH_D_HEIGHT_IN * PT_PER_IN;

/** F1 Helvetica, F2 Helvetica-Bold, F3 Times-Roman, F4 Times-Bold, and the narrow Helvetica. */
export type PdfFont = "F1" | "F2" | "F3" | "F4" | "ArialNarrow";

export type PdfPoint = { readonly x: number; readonly y: number };

export type PathPointIn = { readonly xIn: number; readonly yIn: number };

export type PathSegmentIn =
  | { readonly kind: "L"; readonly to: PathPointIn }
  | { readonly kind: "C"; readonly c1: PathPointIn; readonly c2: PathPointIn; readonly to: PathPointIn };

export type PdfImage = {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly bytes: Uint8Array;
  readonly filter: "DCTDecode" | "FlateDecode";
  /** A PDF `/Decode` array: per channel, the output at sample 0 and at sample 1. */
  readonly decode?: readonly number[];
};

export type PdfPageContent = {
  readonly operators: string;
  readonly images: readonly PdfImage[];
  /** Fill-alpha graphics states the page names, `/GA50` for 0.5. */
  readonly alphas?: ReadonlyMap<string, number>;
};

/** The graphics-state name for one fill alpha, so equal alphas share a state. */
export function alphaStateName(alpha: number): string {
  return `GA${Math.round(Math.min(1, Math.max(0, alpha)) * 1000)}`;
}

function ascii(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function pdfEscape(text: string): string {
  return text
    .replaceAll("\\", "\\\\")
    .replaceAll("(", "\\(")
    .replaceAll(")", "\\)")
    .replaceAll("…", "...")
    .replaceAll("’", "'")
    .replaceAll("‘", "'")
    .replaceAll("–", "-")
    .replaceAll("—", "-")
    // The fonts are WinAnsi, which matches Latin-1 from 0xA0 up, so the middle
    // dot between phone and site (and any accented letter) prints as itself.
    .replace(/[\u00A0-\u00FF]/g, (ch) => `\\${ch.charCodeAt(0).toString(8)}`)
    .replace(/[^\x20-\x7E]/g, "?");
}

export function pageToPdf(xIn: number, yIn: number): PdfPoint {
  return { x: xIn * PT_PER_IN, y: (ARCH_D_HEIGHT_IN - yIn) * PT_PER_IN };
}

export function rgb(color: string): { r: number; g: number; b: number } {
  const hex = color.trim();
  const short = /^#([0-9a-fA-F]{3})$/.exec(hex);
  if (short) {
    const raw = short[1] ?? "000";
    const r = raw.charAt(0);
    const g = raw.charAt(1);
    const b = raw.charAt(2);
    return {
      r: Number.parseInt(`${r}${r}`, 16) / 255,
      g: Number.parseInt(`${g}${g}`, 16) / 255,
      b: Number.parseInt(`${b}${b}`, 16) / 255,
    };
  }
  const long = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (long) {
    const raw = long[1] ?? "000000";
    return {
      r: Number.parseInt(raw.slice(0, 2), 16) / 255,
      g: Number.parseInt(raw.slice(2, 4), 16) / 255,
      b: Number.parseInt(raw.slice(4, 6), 16) / 255,
    };
  }
  return { r: 0.07, g: 0.12, b: 0.16 };
}

export function n(value: number): string {
  return Number(value.toFixed(3)).toString();
}

export class PdfPageBuilder {
  private readonly chunks: string[] = [];
  private readonly images: PdfImage[] = [];
  private imageIndex = 0;
  private readonly alphas = new Map<string, number>();

  /** Fill alpha for what follows, until the matching `restore`. */
  fillAlpha(alpha: number): this {
    const name = alphaStateName(alpha);
    this.alphas.set(name, Math.round(Math.min(1, Math.max(0, alpha)) * 1000) / 1000);
    this.chunks.push(`/${name} gs`);
    return this;
  }

  fillRgb(color: string): this {
    const { r, g, b } = rgb(color);
    this.chunks.push(`${n(r)} ${n(g)} ${n(b)} rg`);
    return this;
  }

  strokeRgb(color: string): this {
    const { r, g, b } = rgb(color);
    this.chunks.push(`${n(r)} ${n(g)} ${n(b)} RG`);
    return this;
  }

  lineWidthIn(widthIn: number): this {
    this.chunks.push(`${n(widthIn * PT_PER_IN)} w`);
    return this;
  }

  rectIn(xIn: number, yIn: number, wIn: number, hIn: number, mode: "s" | "f" | "b"): this {
    const a = pageToPdf(xIn, yIn + hIn);
    this.chunks.push(`${n(a.x)} ${n(a.y)} ${n(wIn * PT_PER_IN)} ${n(hIn * PT_PER_IN)} re ${mode}`);
    return this;
  }

  lineIn(x0: number, y0: number, x1: number, y1: number): this {
    const a = pageToPdf(x0, y0);
    const b = pageToPdf(x1, y1);
    this.chunks.push(`${n(a.x)} ${n(a.y)} m ${n(b.x)} ${n(b.y)} l S`);
    return this;
  }

  /** Push the graphics state, so a clip or dash ends at the matching `restore`. */
  save(): this {
    this.chunks.push("q");
    return this;
  }

  restore(): this {
    this.chunks.push("Q");
    return this;
  }

  /** A dash pattern in inches; an empty list is a solid line. */
  dashIn(dash: readonly number[]): this {
    this.chunks.push(`[${dash.map((item) => n(item * PT_PER_IN)).join(" ")}] 0 d`);
    return this;
  }

  /** Round caps and round joins, as the screen strokes every Shape. */
  roundStroke(): this {
    this.chunks.push("1 J", "1 j");
    return this;
  }

  /**
   * One path in page inches. Each segment is a straight run to a point or a
   * cubic Bezier through two controls; `mode` paints it (S stroke, s close and
   * stroke, f fill, b close fill and stroke, W n clip).
   */
  pathIn(
    start: PathPointIn,
    segments: readonly PathSegmentIn[],
    mode: "S" | "s" | "f" | "b" | "B" | "W n",
  ): this {
    const p = (pt: PathPointIn): string => {
      const out = pageToPdf(pt.xIn, pt.yIn);
      return `${n(out.x)} ${n(out.y)}`;
    };
    const parts = [`${p(start)} m`];
    for (const seg of segments) {
      parts.push(seg.kind === "L" ? `${p(seg.to)} l` : `${p(seg.c1)} ${p(seg.c2)} ${p(seg.to)} c`);
    }
    this.chunks.push(`${parts.join(" ")} ${mode}`);
    return this;
  }

  /**
   * Several closed subpaths painted as one, so a wall outline with a room
   * inside it fills by the even-odd rule (`f*` fill, `b*` fill and stroke) and
   * the room stays open to the Underlay. Each subpath is closed with `h`.
   */
  ringsIn(rings: readonly (readonly PathPointIn[])[], mode: "f*" | "b*" | "s"): this {
    const p = (pt: PathPointIn): string => {
      const out = pageToPdf(pt.xIn, pt.yIn);
      return `${n(out.x)} ${n(out.y)}`;
    };
    const parts = rings
      .filter((ring) => ring.length >= 2)
      .map((ring) => `${p(ring[0]!)} m ${ring.slice(1).map((pt) => `${p(pt)} l`).join(" ")} h`);
    if (parts.length > 0) {
      this.chunks.push(`${parts.join(" ")} ${mode}`);
    }
    return this;
  }

  circleIn(cx: number, cy: number, r: number, mode: "s" | "f" | "b"): this {
    const k = 0.5522847498 * r;
    const p = (xIn: number, yIn: number): string => {
      const pt = pageToPdf(xIn, yIn);
      return `${n(pt.x)} ${n(pt.y)}`;
    };
    this.chunks.push(
      `${p(cx + r, cy)} m`,
      `${p(cx + r, cy - k)} ${p(cx + k, cy - r)} ${p(cx, cy - r)} c`,
      `${p(cx - k, cy - r)} ${p(cx - r, cy - k)} ${p(cx - r, cy)} c`,
      `${p(cx - r, cy + k)} ${p(cx - k, cy + r)} ${p(cx, cy + r)} c`,
      `${p(cx + k, cy + r)} ${p(cx + r, cy + k)} ${p(cx + r, cy)} c ${mode}`,
    );
    return this;
  }

  textIn(input: {
    xIn: number;
    yIn: number;
    text: string;
    sizePt: number;
    font?: PdfFont;
    color?: string;
    widthScale?: number;
  }): this {
    const pt = pageToPdf(input.xIn, input.yIn);
    const font = input.font ?? "F1";
    if (input.color) {
      this.fillRgb(input.color);
    }
    const scale = input.widthScale ?? (font === "ArialNarrow" ? 82 : 100);
    this.chunks.push(
      "BT",
      `/${font} ${n(input.sizePt)} Tf`,
      `${n(scale)} Tz`,
      `${n(pt.x)} ${n(pt.y)} Td`,
      `(${pdfEscape(input.text)}) Tj`,
      "ET",
    );
    return this;
  }

  /**
   * Text with a paper halo, as `.device-label` wears a white text-shadow so a
   * tag reads over Underlay walls: a white outline first (render mode 1),
   * then the ink on top.
   */
  haloTextIn(input: {
    xIn: number;
    yIn: number;
    text: string;
    sizePt: number;
    color: string;
    halo: string;
    font?: "F1" | "F2";
    /** Extra space after every letter, in points (`Tc`), reset after the run. */
    charSpacingPt?: number;
  }): this {
    const pt = pageToPdf(input.xIn, input.yIn);
    const { r, g, b } = rgb(input.halo);
    const body = [
      `/${input.font ?? "F1"} ${n(input.sizePt)} Tf`,
      "100 Tz",
      `${n(input.charSpacingPt ?? 0)} Tc`,
      `${n(pt.x)} ${n(pt.y)} Td`,
      `(${pdfEscape(input.text)}) Tj`,
      "0 Tc",
    ];
    this.chunks.push(
      "q",
      `${n(r)} ${n(g)} ${n(b)} RG`,
      // A stroke under the fill, 40% of the size and never under 2 pt:
      // about a fifth of the size shows white each side (halo.ts).
      `${n(haloWidthPt(input.sizePt))} w`,
      "1 j",
      "BT",
      "1 Tr",
      ...body,
      "ET",
      "Q",
    );
    this.fillRgb(input.color);
    this.chunks.push("BT", "0 Tr", ...body, "ET");
    return this;
  }

  stripText(input: {
    sxIn: number;
    syIn: number;
    text: string;
    sizePt: number;
    font?: PdfFont;
    color?: string;
    widthScale?: number;
  }): this {
    const font = input.font ?? "F1";
    if (input.color) {
      this.fillRgb(input.color);
    }
    const scale = input.widthScale ?? (font === "ArialNarrow" ? 82 : 100);
    const e = (ARCH_D_WIDTH_IN - STRIP_RIGHT_IN - STRIP_HEIGHT_IN + input.syIn) * PT_PER_IN;
    const f = (STRIP_INSET_Y_IN + input.sxIn) * PT_PER_IN;
    // The strip is stood up along the right edge, turned a quarter turn
    // counterclockwise (`rotate(-90deg)` in title-block.css): its run goes up
    // the page and its top faces the page's left. That is a rotation, never a
    // flip, so the text matrix is [0 1 -1 0]: glyph x runs up the page and
    // glyph up points left, and the words read bottom to top as on screen.
    this.chunks.push(
      "q",
      `0 1 -1 0 ${n(e)} ${n(f)} cm`,
      "BT",
      `/${font} ${n(input.sizePt)} Tf`,
      `${n(scale)} Tz`,
      "0 0 Td",
      `(${pdfEscape(input.text)}) Tj`,
      "ET",
      "Q",
    );
    return this;
  }

  /** Operators written by a caller that builds its own path, such as a Block figure. */
  raw(operators: string): this {
    this.chunks.push(operators);
    return this;
  }

  stripRect(sxIn: number, syIn: number, wIn: number, hIn: number, mode: "s" | "f" | "b"): this {
    const e = (ARCH_D_WIDTH_IN - STRIP_RIGHT_IN - STRIP_HEIGHT_IN) * PT_PER_IN;
    const f = STRIP_INSET_Y_IN * PT_PER_IN;
    this.chunks.push(
      "q",
      // A swap of axes (strip x up the page, strip y to the right) places a
      // plain rectangle exactly; only text needs the true rotation above.
      `0 1 1 0 ${n(e)} ${n(f)} cm`,
      `${n(sxIn * PT_PER_IN)} ${n(syIn * PT_PER_IN)} ${n(wIn * PT_PER_IN)} ${n(hIn * PT_PER_IN)} re ${mode}`,
      "Q",
    );
    return this;
  }

  imageIn(input: {
    xIn: number;
    yIn: number;
    wIn: number;
    hIn: number;
    widthPx: number;
    heightPx: number;
    bytes: Uint8Array;
    filter: "DCTDecode" | "FlateDecode";
    decode?: readonly number[];
  }): this {
    this.imageIndex += 1;
    const name = `Im${this.imageIndex}`;
    this.images.push({
      name,
      width: input.widthPx,
      height: input.heightPx,
      bytes: input.bytes,
      filter: input.filter,
      ...(input.decode ? { decode: input.decode } : {}),
    });
    const origin = pageToPdf(input.xIn, input.yIn + input.hIn);
    this.chunks.push(
      "q",
      `${n(input.wIn * PT_PER_IN)} 0 0 ${n(input.hIn * PT_PER_IN)} ${n(origin.x)} ${n(origin.y)} cm`,
      `/${name} Do`,
      "Q",
    );
    return this;
  }

  build(): PdfPageContent {
    return {
      operators: `${this.chunks.join("\n")}\n`,
      images: this.images,
      ...(this.alphas.size > 0 ? { alphas: new Map(this.alphas) } : {}),
    };
  }
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) {
    return a;
  }
  if (pb <= pc) {
    return b;
  }
  return c;
}

function pngSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 137 &&
    bytes[1] === 80 &&
    bytes[2] === 78 &&
    bytes[3] === 71 &&
    bytes[4] === 13 &&
    bytes[5] === 10 &&
    bytes[6] === 26 &&
    bytes[7] === 10
  );
}

function readPngChunks(bytes: Uint8Array): { type: string; data: Uint8Array }[] {
  const chunks: { type: string; data: Uint8Array }[] = [];
  let offset = 8;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(bytes[offset + 4]!, bytes[offset + 5]!, bytes[offset + 6]!, bytes[offset + 7]!);
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    chunks.push({ type, data });
    offset += 12 + length;
    if (type === "IEND") {
      break;
    }
  }
  return chunks;
}

export function decodePngRgb(bytes: Uint8Array): { width: number; height: number; rgb: Uint8Array } | null {
  if (!pngSignature(bytes)) {
    return null;
  }
  const chunks = readPngChunks(bytes);
  const ihdr = chunks.find((chunk) => chunk.type === "IHDR")?.data;
  if (!ihdr || ihdr.length < 13) {
    return null;
  }
  const view = new DataView(ihdr.buffer, ihdr.byteOffset, ihdr.byteLength);
  const width = view.getUint32(0);
  const height = view.getUint32(4);
  const bitDepth = ihdr[8];
  const colorType = ihdr[9];
  const interlace = ihdr[12];
  if (bitDepth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) {
    return null;
  }
  const compressed = concat(chunks.filter((chunk) => chunk.type === "IDAT").map((chunk) => chunk.data));
  let inflated: Uint8Array;
  try {
    inflated = unzlibSync(compressed);
  } catch {
    return null;
  }
  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  if (inflated.length < (stride + 1) * height) {
    return null;
  }
  const recon = new Uint8Array(stride * height);
  let src = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = inflated[src] ?? 0;
    src += 1;
    if (filter > 4) {
      return null;
    }
    const row = y * stride;
    const prev = row - stride;
    for (let i = 0; i < stride; i += 1) {
      const filt = inflated[src + i] ?? 0;
      const a = i >= bpp ? recon[row + i - bpp]! : 0;
      const b = y > 0 ? recon[prev + i]! : 0;
      const c = y > 0 && i >= bpp ? recon[prev + i - bpp]! : 0;
      let value = filt;
      if (filter === 1) {
        value = (filt + a) & 255;
      } else if (filter === 2) {
        value = (filt + b) & 255;
      } else if (filter === 3) {
        value = (filt + Math.floor((a + b) / 2)) & 255;
      } else if (filter === 4) {
        value = (filt + paethPredictor(a, b, c)) & 255;
      }
      recon[row + i] = value;
    }
    src += stride;
  }
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i += 1) {
    rgb[i * 3] = recon[i * bpp]!;
    rgb[i * 3 + 1] = recon[i * bpp + 1]!;
    rgb[i * 3 + 2] = recon[i * bpp + 2]!;
  }
  return { width, height, rgb };
}

export function imageFromBytes(input: { mimeType: string; bytes: Uint8Array }): {
  width: number;
  height: number;
  bytes: Uint8Array;
  filter: "DCTDecode" | "FlateDecode";
} | null {
  const mime = input.mimeType.toLowerCase();
  if (mime.includes("jpeg") || mime.includes("jpg")) {
    if (input.bytes[0] !== 0xff || input.bytes[1] !== 0xd8) {
      return null;
    }
    let width = 0;
    let height = 0;
    let offset = 2;
    while (offset + 8 < input.bytes.length) {
      if (input.bytes[offset] !== 0xff) {
        break;
      }
      const marker = input.bytes[offset + 1] ?? 0;
      const size = (input.bytes[offset + 2]! << 8) + input.bytes[offset + 3]!;
      if (marker === 0xc0 || marker === 0xc2) {
        height = (input.bytes[offset + 5]! << 8) + input.bytes[offset + 6]!;
        width = (input.bytes[offset + 7]! << 8) + input.bytes[offset + 8]!;
        break;
      }
      offset += 2 + size;
    }
    if (width <= 0 || height <= 0) {
      return null;
    }
    return { width, height, bytes: input.bytes, filter: "DCTDecode" };
  }
  const png = decodePngRgb(input.bytes);
  if (!png) {
    return null;
  }
  return {
    width: png.width,
    height: png.height,
    bytes: zlibSync(png.rgb),
    filter: "FlateDecode",
  };
}

export function writeArchDPdf(pages: readonly PdfPageContent[]): Uint8Array {
  if (pages.length === 0) {
    throw new Error("This Project has no Sheets to Issue");
  }
  const objects: Uint8Array[] = [];
  const add = (body: Uint8Array | string): number => {
    objects.push(typeof body === "string" ? ascii(body) : body);
    return objects.length;
  };

  const pageObjectNumbers: number[] = [];
  const catalogId = add("%placeholder");
  const pagesId = add("%placeholder");
  const fontRegular = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const fontBold = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const fontTimes = add("<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>");
  const fontTimesBold = add("<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>");
  const fontNarrow = add(
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding /Name /ArialNarrow >>",
  );

  for (const page of pages) {
    const imageIds = page.images.map((image) => {
      const stream = `\nstream\n`;
      const end = `\nendstream`;
      const dict = ascii(
        `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8${image.decode ? ` /Decode [${image.decode.map((value) => n(value)).join(" ")}]` : ""} /Filter /${image.filter} /Length ${image.bytes.length} >>${stream}`,
      );
      return add(concat([dict, image.bytes, ascii(end)]));
    });
    const contentBytes = ascii(page.operators);
    const contentId = add(
      concat([ascii(`<< /Length ${contentBytes.length} >>\nstream\n`), contentBytes, ascii("\nendstream")]),
    );
    const xobjects =
      page.images.length === 0
        ? ""
        : ` /XObject << ${page.images.map((image, index) => `/${image.name} ${imageIds[index]} 0 R`).join(" ")} >>`;
    const states = page.alphas && page.alphas.size > 0
      ? ` /ExtGState << ${[...page.alphas].map(([name, alpha]) => `/${name} << /Type /ExtGState /ca ${n(alpha)} >>`).join(" ")} >>`
      : "";
    pageObjectNumbers.push(
      add(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${ARCH_D_WIDTH_PT} ${ARCH_D_HEIGHT_PT}] /Contents ${contentId} 0 R /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R /ArialNarrow ${fontNarrow} 0 R /F3 ${fontTimes} 0 R /F4 ${fontTimesBold} 0 R >>${xobjects}${states} >> >>`,
      ),
    );
  }

  objects[catalogId - 1] = ascii(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  objects[pagesId - 1] = ascii(
    `<< /Type /Pages /Kids [${pageObjectNumbers.map((id) => `${id} 0 R`).join(" ")}] /Count ${pages.length} >>`,
  );

  const header = ascii("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  const chunks: Uint8Array[] = [header];
  const offsets = [0];
  let offset = header.length;
  objects.forEach((body, index) => {
    const object = concat([ascii(`${index + 1} 0 obj\n`), body, ascii("\nendobj\n")]);
    offsets.push(offset);
    chunks.push(object);
    offset += object.length;
  });
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${offset}\n%%EOF\n`;
  chunks.push(ascii(xref), ascii(trailer));
  return concat(chunks);
}

export type IssuePdfInspection = {
  readonly pageCount: number;
  readonly mediaBoxes: readonly { readonly widthIn: number; readonly heightIn: number }[];
  readonly text: readonly string[];
  readonly hasImage: readonly boolean[];
};

function latin1(bytes: Uint8Array): string {
  return Array.from(bytes, (value) => String.fromCharCode(value)).join("");
}

function pdfObjects(text: string): Map<number, string> {
  const objects = new Map<number, string>();
  const re = /(\d+)\s+0\s+obj\n([\s\S]*?)\nendobj\n/g;
  for (const match of text.matchAll(re)) {
    objects.set(Number(match[1]), match[2] ?? "");
  }
  return objects;
}

function tjStrings(source: string): string[] {
  const strings: string[] = [];
  const tj = /\((?:\\.|[^\\)])*\)\s*Tj/g;
  for (const match of source.matchAll(tj)) {
    const raw = match[0].slice(1, match[0].lastIndexOf(")"));
    strings.push(raw.replaceAll("\\(", "(").replaceAll("\\)", ")").replaceAll("\\\\", "\\"));
  }
  return strings;
}

function refId(source: string, key: string): number | null {
  const match = new RegExp(`/${key}\\s+(\\d+)\\s+0\\s+R`).exec(source);
  return match ? Number(match[1]) : null;
}

export function inspectIssuePdf(bytes: Uint8Array): IssuePdfInspection {
  const text = latin1(bytes);
  if (!text.startsWith("%PDF-")) {
    throw new Error("Issued file is not a PDF");
  }
  const objects = pdfObjects(text);
  const pagesObj = [...objects.values()].find((body) => /\/Type\s*\/Pages\b/.test(body) && /\/Kids\s*\[/.test(body));
  const kidIds = [...(pagesObj ?? "").matchAll(/(\d+)\s+0\s+R/g)].map((match) => Number(match[1]));
  const pageBodies = kidIds
    .map((id) => objects.get(id) ?? "")
    .filter((body) => /\/Type\s*\/Page\b/.test(body));
  const mediaBoxes = pageBodies.map((body) => {
    const match = /\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(body);
    if (!match) {
      return { widthIn: 0, heightIn: 0 };
    }
    return {
      widthIn: (Number(match[3]) - Number(match[1])) / PT_PER_IN,
      heightIn: (Number(match[4]) - Number(match[2])) / PT_PER_IN,
    };
  });
  const extracted = pageBodies.map((body) => {
    const contentId = refId(body, "Contents");
    const content = contentId ? (objects.get(contentId) ?? "") : body;
    return tjStrings(content).join(" ");
  });
  const hasImage = pageBodies.map((body) => /\/Im\d+\s+\d+\s+0\s+R/.test(body) || /\/XObject\b/.test(body));
  const pageCountMatch = /\/Count\s+(\d+)/.exec(pagesObj ?? "");
  return {
    pageCount: pageCountMatch ? Number(pageCountMatch[1]) : pageBodies.length,
    mediaBoxes,
    text: extracted,
    hasImage,
  };
}
