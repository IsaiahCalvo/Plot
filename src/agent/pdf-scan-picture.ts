import { shownPageBox } from "../document/pdf-page-box.ts";
import { decodePDFRawStream, PDFArray, PDFDict, type PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef, type PDFObject } from "pdf-lib";
import { loadBroughtPdf } from "../document/pdf-unlock.ts";
import { picturePixels } from "./picture-pixels.ts";

/**
 * The scan inside a PDF plan, as pixels: a scanned sheet saved as a PDF is one picture filling the page and
 * nothing else (Cape May PD, Fort Lee BOE). Clean scan works on pixels, so it takes this picture out, turned
 * as the page shows, and the plan becomes a picture plan on the same spot. A page that draws anything besides
 * its one picture (lines, words, a second picture) is a drawn plan, not a scan, and is left alone with the reason.
 */

export type PdfScan = { readonly width: number; readonly height: number; readonly rgb: Uint8Array };
export type PdfScanRead = { readonly scan: PdfScan } | { readonly reason: string };

type Matrix = [number, number, number, number, number, number];
const times = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[1] * n[2],
  m[0] * n[1] + m[1] * n[3],
  m[2] * n[0] + m[3] * n[2],
  m[2] * n[1] + m[3] * n[3],
  m[4] * n[0] + m[5] * n[2] + n[4],
  m[4] * n[1] + m[5] * n[3] + n[5],
];

const latin1 = (bytes: Uint8Array): string => {
  let out = "";
  for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return out;
};

/** The page's drawing, every content stream run together, decoded. */
function contentOf(doc: PDFDocument, pageIndex: number): string | null {
  const node = doc.getPage(pageIndex).node;
  const raw = node.get(PDFName.of("Contents"));
  const parts: PDFObject[] = [];
  const contents = raw instanceof PDFRef ? doc.context.lookup(raw) : raw;
  if (contents instanceof PDFArray) for (let i = 0; i < contents.size(); i += 1) parts.push(doc.context.lookup(contents.get(i))!);
  else if (contents) parts.push(contents);
  let text = "";
  for (const part of parts) {
    if (!(part instanceof PDFRawStream)) return null;
    const filtered = part.dict.get(PDFName.of("Filter"));
    text += `${latin1(filtered ? decodePDFRawStream(part).decode() : part.getContents())}\n`;
  }
  return text;
}

/** Operators a page that only shows one picture may use: save, restore, place, a graphics state, the picture. */
const QUIET = new Set(["q", "Q", "cm", "gs", "Do", "w", "J", "j", "M", "d", "i", "ri", "BDC", "BMC", "EMC", "BX", "EX", "MP", "DP"]);

const num = (value: PDFObject | undefined): number | null => (value instanceof PDFNumber ? value.asNumber() : null);
const nameOf = (value: PDFObject | undefined): string | null => (value instanceof PDFName ? value.decodeText() : null);

/** RGB of an 8-bit picture in one of the color spaces a scanner writes. */
function toRgb(doc: PDFDocument, space: PDFObject | undefined, data: Uint8Array, count: number): Uint8Array | string {
  const out = new Uint8Array(count * 3);
  const resolved = space instanceof PDFRef ? doc.context.lookup(space) : space;
  let kind = nameOf(resolved);
  let channels = kind === "DeviceGray" || kind === "CalGray" ? 1 : kind === "DeviceRGB" || kind === "CalRGB" ? 3 : kind === "DeviceCMYK" ? 4 : 0;
  if (resolved instanceof PDFArray) {
    kind = nameOf(resolved.get(0));
    if (kind === "ICCBased") {
      const profile = doc.context.lookup(resolved.get(1));
      channels = profile instanceof PDFRawStream ? (num(profile.dict.get(PDFName.of("N"))) ?? 0) : 0;
    } else if (kind === "CalGray") channels = 1;
    else if (kind === "CalRGB") channels = 3;
    else if (kind === "Indexed") {
      const base = toRgbBase(doc, resolved.get(1));
      const lookupRaw = doc.context.lookup(resolved.get(3));
      const table = lookupRaw instanceof PDFRawStream ? (lookupRaw.dict.get(PDFName.of("Filter")) ? decodePDFRawStream(lookupRaw).decode() : lookupRaw.getContents()) : lookupRaw && "asBytes" in lookupRaw ? (lookupRaw as { asBytes(): Uint8Array }).asBytes() : null;
      if (!base || !table || data.length < count) return "its picture's colors are in a form Plot does not read";
      for (let i = 0; i < count; i += 1) {
        const at = data[i]! * base;
        if (base === 1) out.fill(table[at] ?? 255, i * 3, i * 3 + 3);
        else for (let c = 0; c < 3; c += 1) out[i * 3 + c] = table[at + c] ?? 255;
      }
      return out;
    }
  }
  if (channels !== 1 && channels !== 3 && channels !== 4) return "its picture's colors are in a form Plot does not read";
  if (data.length < count * channels) return "its picture is cut short";
  for (let i = 0; i < count; i += 1) {
    if (channels === 1) out.fill(data[i]!, i * 3, i * 3 + 3);
    else if (channels === 3) out.set(data.subarray(i * 3, i * 3 + 3), i * 3);
    else {
      const [c, m, y, k] = [data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!, data[i * 4 + 3]!];
      out[i * 3] = 255 - Math.min(255, c + k);
      out[i * 3 + 1] = 255 - Math.min(255, m + k);
      out[i * 3 + 2] = 255 - Math.min(255, y + k);
    }
  }
  return out;
}

/** An Indexed table's base: 1 for gray, 3 for RGB, null for anything else. */
function toRgbBase(doc: PDFDocument, space: PDFObject | undefined): 1 | 3 | null {
  const resolved = space instanceof PDFRef ? doc.context.lookup(space) : space;
  const kind = resolved instanceof PDFArray ? nameOf(resolved.get(0)) : nameOf(resolved);
  if (kind === "DeviceGray" || kind === "CalGray") return 1;
  if (kind === "DeviceRGB" || kind === "CalRGB") return 3;
  if (kind === "ICCBased" && resolved instanceof PDFArray) {
    const profile = doc.context.lookup(resolved.get(1));
    const n = profile instanceof PDFRawStream ? num(profile.dict.get(PDFName.of("N"))) : null;
    return n === 1 ? 1 : n === 3 ? 3 : null;
  }
  return null;
}

/** The picture turned clockwise by a page's /Rotate, so it stands as the page shows. */
function turned(scan: PdfScan, degrees: number): PdfScan {
  const turns = (((Math.round(degrees / 90) % 4) + 4) % 4) as 0 | 1 | 2 | 3;
  if (turns === 0) return scan;
  const { width: w, height: h, rgb } = scan;
  const W = turns === 2 ? w : h;
  const H = turns === 2 ? h : w;
  const out = new Uint8Array(W * H * 3);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const [X, Y] = turns === 1 ? [h - 1 - y, x] : turns === 2 ? [w - 1 - x, h - 1 - y] : [y, w - 1 - x];
      const from = (y * w + x) * 3;
      const to = (Y * W + X) * 3;
      out[to] = rgb[from]!;
      out[to + 1] = rgb[from + 1]!;
      out[to + 2] = rgb[from + 2]!;
    }
  }
  return { width: W, height: H, rgb: out };
}

/** The one picture a scanned PDF page shows, filling the page, as it shows; or why there is none to take. */
export async function pdfPageScan(bytes: Uint8Array, page: number): Promise<PdfScanRead> {
  let doc: PDFDocument;
  try {
    doc = await loadBroughtPdf(bytes);
  } catch {
    return { reason: "Plot could not read the PDF" };
  }
  if (page < 1 || page > doc.getPageCount()) return { reason: "the PDF has no such page" };
  const pdfPage = doc.getPage(page - 1);
  const content = contentOf(doc, page - 1);
  if (content === null) return { reason: "Plot could not read the page's drawing" };
  const xobjects = pdfPage.node.Resources()?.lookupMaybe(PDFName.of("XObject"), PDFDict);
  // Walk the drawing: numbers and names stack up, an operator takes them.
  const tokens = content.match(/\/[^\s/<>[\]()%]+|-?\d*\.?\d+(?:[eE][-+]?\d+)?|[A-Za-z'"*]+|<<|>>|\[|\]|\([^)]*\)|<[0-9A-Fa-f\s]*>/g) ?? [];
  let ctm: Matrix = [1, 0, 0, 1, 0, 0];
  const saved: Matrix[] = [];
  const stack: string[] = [];
  let shown: { name: string; at: Matrix } | null = null;
  for (const token of tokens) {
    if (!/^[A-Za-z'"*]+$/.test(token) || token === "true" || token === "false" || token === "null") {
      stack.push(token);
      continue;
    }
    if (token === "BI") return { reason: "the page holds its picture inline, which Plot does not take out" };
    if (!QUIET.has(token)) return { reason: "the page draws lines or words besides a picture, so it is a drawn plan, not a scan" };
    if (token === "q") saved.push(ctm);
    else if (token === "Q") ctm = saved.pop() ?? [1, 0, 0, 1, 0, 0];
    else if (token === "cm") {
      const m = stack.slice(-6).map(Number);
      if (m.length === 6 && m.every(Number.isFinite)) ctm = times(m as Matrix, ctm);
    } else if (token === "Do") {
      const name = stack.at(-1)?.slice(1) ?? "";
      if (shown) return { reason: "the page shows more than one picture" };
      shown = { name, at: ctm };
    }
    stack.length = 0;
  }
  if (!shown) return { reason: "the page shows no picture" };
  const target = xobjects?.get(PDFName.of(shown.name));
  const image = target instanceof PDFRef ? doc.context.lookup(target) : target;
  if (!(image instanceof PDFRawStream) || nameOf(image.dict.get(PDFName.of("Subtype"))) !== "Image") return { reason: "the page draws a form, not a scanned picture" };
  // The picture must fill the page (the box a reader shows), upright: then its pixels are the page.
  const box = shownPageBox(pdfPage);
  const [a, b, c, d, e, f] = shown.at;
  const slack = 0.01 * Math.max(box.width, box.height);
  if (Math.abs(b) > 1e-6 || Math.abs(c) > 1e-6 || a <= 0 || d <= 0) return { reason: "its picture sits turned or flipped on the page" };
  if (Math.abs(e - box.left) > slack || Math.abs(f - box.bottom) > slack || Math.abs(a - box.width) > slack || Math.abs(d - box.height) > slack) return { reason: "its picture does not fill the page" };
  const dict = image.dict;
  if (dict.get(PDFName.of("ImageMask"))?.toString() === "true") return { reason: "its picture is a one-color mask" };
  const width = num(dict.get(PDFName.of("Width"))) ?? 0;
  const height = num(dict.get(PDFName.of("Height"))) ?? 0;
  if (width < 2 || height < 2) return { reason: "its picture is empty" };
  const filterRaw = dict.get(PDFName.of("Filter"));
  const filters = filterRaw instanceof PDFArray ? Array.from({ length: filterRaw.size() }, (_, i) => nameOf(filterRaw.get(i))) : filterRaw ? [nameOf(filterRaw)] : [];
  let scan: PdfScan;
  if (filters.at(-1) === "DCTDecode" || filters.at(-1) === "JPXDecode") {
    if (filters.at(-1) === "JPXDecode" || filters.length > 1) return { reason: "its picture is packed in a form Plot does not read (JPEG 2000)" };
    const jpeg = await picturePixels("image/jpeg", image.getContents());
    if (!jpeg) return { reason: "Plot could not read its JPEG picture" };
    scan = { width: jpeg.width, height: jpeg.height, rgb: Uint8Array.from(jpeg.rgb) };
  } else {
    if (filters.some((name) => name === "CCITTFaxDecode" || name === "JBIG2Decode")) return { reason: "its picture is a fax-packed black and white scan (CCITT or JBIG2), which Plot does not read" };
    const parms = dict.get(PDFName.of("DecodeParms"));
    const predictor = parms instanceof PDFDict ? num(parms.get(PDFName.of("Predictor"))) : null;
    if (predictor !== null && predictor > 1) return { reason: "its picture is packed in a form Plot does not read (a predictor)" };
    if (num(dict.get(PDFName.of("BitsPerComponent"))) !== 8) return { reason: "its picture is not 8 bits a color" };
    let data: Uint8Array;
    try {
      data = filters.length ? decodePDFRawStream(image).decode() : image.getContents();
    } catch {
      return { reason: "Plot could not unpack its picture" };
    }
    const rgb = toRgb(doc, dict.get(PDFName.of("ColorSpace")), data, width * height);
    if (typeof rgb === "string") return { reason: rgb };
    scan = { width, height, rgb };
  }
  return { scan: turned(scan, pdfPage.getRotation().angle) };
}
