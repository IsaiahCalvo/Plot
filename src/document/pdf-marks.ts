import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, PDFObjectCopier, PDFRawStream, PDFRef, PDFStream } from "pdf-lib";

/**
 * Customer marks (KAL-671, Lopatcong MS blind test): the dots, clouds and words someone drew on the plan's PDF in
 * a viewer. They are PDF annotations, not page content, and Plot draws the page content only (pdf.js with
 * annotations off on the desk, pdf-lib's embedded page in print), so the customer's whole scope went missing.
 *
 * Each mark carries its own picture, an appearance stream, which is what every viewer shows. Here those pictures
 * are gathered into one form the size of the page, each set on its /Rect as the PDF rules say (ISO 32000-1,
 * 12.5.5). Print draws that form over the plan; the desk draws a one-page PDF holding only that form. Nothing is
 * redrawn by Plot, so a mark looks as it does in Acrobat or Bluebeam.
 */

export type PdfMarksBox = { readonly left: number; readonly bottom: number; readonly right: number; readonly top: number };

/** Not marks: a link is a click target and a pop-up is a comment's window, neither is drawn on the page. */
const NOT_DRAWN = new Set(["/Link", "/Popup"]);
const HIDDEN = 2;
const NO_VIEW = 32;

const numbers = (array: PDFArray | undefined): number[] => (array ? array.asArray().map((item) => (item instanceof PDFNumber ? item.asNumber() : Number.NaN)) : []);

/** The stream a viewer draws for this mark: /AP /N, or the state /AS names when /N holds several. */
function appearanceOf(annotation: PDFDict): PDFStream | null {
  const ap = annotation.lookupMaybe(PDFName.of("AP"), PDFDict);
  const normal = ap?.lookup(PDFName.of("N"));
  if (normal instanceof PDFStream) return normal;
  if (normal instanceof PDFDict) {
    const state = annotation.lookupMaybe(PDFName.of("AS"), PDFName);
    const picked = state ? normal.lookup(state) : undefined;
    return picked instanceof PDFStream ? picked : null;
  }
  return null;
}

type Drawn = { readonly stream: PDFStream; readonly place: readonly number[]; readonly alpha: number };

/** Each mark a viewer shows on this page, with the matrix that sets its picture on its /Rect. */
function drawnMarks(doc: PDFDocument, pageIndex: number): Drawn[] {
  const annots = doc.getPage(pageIndex).node.Annots();
  if (!annots) return [];
  const out: Drawn[] = [];
  for (let i = 0; i < annots.size(); i += 1) {
    const annotation = annots.lookupMaybe(i, PDFDict);
    if (!annotation) continue;
    const subtype = annotation.lookupMaybe(PDFName.of("Subtype"), PDFName)?.asString() ?? "";
    const flags = annotation.lookupMaybe(PDFName.of("F"), PDFNumber)?.asNumber() ?? 0;
    if (NOT_DRAWN.has(subtype) || (flags & HIDDEN) !== 0 || (flags & NO_VIEW) !== 0) continue;
    const stream = appearanceOf(annotation);
    const rect = numbers(annotation.lookupMaybe(PDFName.of("Rect"), PDFArray));
    if (!stream || rect.length < 4 || !rect.every(Number.isFinite)) continue;
    const bbox = numbers(stream.dict.lookupMaybe(PDFName.of("BBox"), PDFArray));
    if (bbox.length < 4 || !bbox.every(Number.isFinite)) continue;
    const m = numbers(stream.dict.lookupMaybe(PDFName.of("Matrix"), PDFArray));
    const [a, b, c, d, e, f] = m.length === 6 && m.every(Number.isFinite) ? (m as [number, number, number, number, number, number]) : [1, 0, 0, 1, 0, 0];
    // The appearance box under its own matrix, then its bounds: that box lands on the /Rect.
    const corners = [[bbox[0]!, bbox[1]!], [bbox[2]!, bbox[1]!], [bbox[2]!, bbox[3]!], [bbox[0]!, bbox[3]!]].map(([x, y]) => [a * x! + c * y! + e, b * x! + d * y! + f]);
    const tx0 = Math.min(...corners.map((p) => p[0]!));
    const ty0 = Math.min(...corners.map((p) => p[1]!));
    const tw = Math.max(...corners.map((p) => p[0]!)) - tx0;
    const th = Math.max(...corners.map((p) => p[1]!)) - ty0;
    const rx0 = Math.min(rect[0]!, rect[2]!);
    const ry0 = Math.min(rect[1]!, rect[3]!);
    const sx = tw > 0 ? Math.abs(rect[2]! - rect[0]!) / tw : 1;
    const sy = th > 0 ? Math.abs(rect[3]! - rect[1]!) / th : 1;
    const alpha = annotation.lookupMaybe(PDFName.of("CA"), PDFNumber)?.asNumber() ?? 1;
    out.push({ stream, place: [sx, 0, 0, sy, rx0 - tx0 * sx, ry0 - ty0 * sy], alpha: alpha >= 0 && alpha < 1 ? alpha : 1 });
  }
  return out;
}

/**
 * A dot made with a pen is a line that ends where it starts, with a round cap ("x y m x y l S"). Acrobat and
 * Bluebeam draw the cap; a browser canvas, which pdf.js draws on, drops a line with no length, so the dot went
 * missing on the desk and in `page render`. The end moves a hundredth of a point, far less than a pixel.
 */
const DOT = /(-?[\d.]+)\s+(-?[\d.]+)\s+m\s+\1\s+\2\s+l\b/g;

/** The mark's picture copied into `out`, its pen dots given a length. Copied as it is on any doubt. */
function copyPicture(out: PDFDocument, copier: PDFObjectCopier, stream: PDFStream): PDFRef {
  const copied = copier.copy(stream);
  try {
    if (copied instanceof PDFRawStream) {
      const was = Array.from(decodePDFRawStream(copied).decode(), (byte) => String.fromCharCode(byte)).join("");
      const next = was.replace(DOT, (_all, x: string, y: string) => `${x} ${y} m ${(Number(x) + 0.01).toFixed(4)} ${y} l`);
      if (next !== was) {
        const made = out.context.flateStream(Uint8Array.from(next, (ch) => ch.charCodeAt(0)));
        for (const [key, value] of copied.dict.entries()) {
          if (!["/Length", "/Filter", "/DecodeParms"].includes(key.asString())) made.dict.set(key, value);
        }
        return out.context.register(made);
      }
    }
  } catch {
    // Left as the file has it.
  }
  return out.context.register(copied);
}

/** How many marks a viewer shows on this page (0-based). */
export function countPdfMarks(doc: PDFDocument, pageIndex: number): number {
  try {
    return drawnMarks(doc, pageIndex).length;
  } catch {
    return 0;
  }
}

const fine = (value: number): string => {
  const text = value.toFixed(6).replace(/\.?0+$/, "");
  return text === "-0" ? "0" : text;
};

/**
 * The page's marks as one form in `out`, in the page's own space with `box` at the origin: the same space the
 * embedded plan page has (print-underlay-pdf.ts), so one matrix places both. Null when the page has none.
 */
export function embedPdfMarks(out: PDFDocument, source: PDFDocument, pageIndex: number, box: PdfMarksBox): PDFRef | null {
  const marks = drawnMarks(source, pageIndex);
  if (marks.length === 0) return null;
  const copier = PDFObjectCopier.for(source.context, out.context);
  const xobjects = out.context.obj({}) as PDFDict;
  const states = out.context.obj({}) as PDFDict;
  const lines: string[] = [];
  marks.forEach((mark, i) => {
    xobjects.set(PDFName.of(`M${i}`), copyPicture(out, copier, mark.stream));
    if (mark.alpha < 1) states.set(PDFName.of(`A${i}`), out.context.obj({ Type: "ExtGState", CA: mark.alpha, ca: mark.alpha }));
    lines.push(`q ${mark.alpha < 1 ? `/A${i} gs ` : ""}${mark.place.map(fine).join(" ")} cm /M${i} Do Q`);
  });
  const form = out.context.flateStream(lines.join("\n"), {
    Type: "XObject",
    Subtype: "Form",
    FormType: 1,
    BBox: [box.left, box.bottom, box.right, box.top],
    Matrix: [1, 0, 0, 1, -box.left, -box.bottom],
    Resources: { XObject: xobjects, ExtGState: states },
  });
  return out.context.register(form);
}

/**
 * A one-page PDF that holds only the page's marks, the same size and turn as the page, for the desk to draw
 * over the plan with pdf.js on a clear canvas. Null when the page has no marks or the file will not load.
 */
export async function pdfMarksOnly(bytes: Uint8Array, pageNumber: number): Promise<Uint8Array | null> {
  try {
    const source = await PDFDocument.load(bytes, { updateMetadata: false });
    const pageIndex = Math.min(Math.max(1, Math.round(pageNumber || 1)), source.getPageCount()) - 1;
    const from = source.getPage(pageIndex);
    const crop = from.getCropBox();
    const box = { left: crop.x, bottom: crop.y, right: crop.x + crop.width, top: crop.y + crop.height };
    const out = await PDFDocument.create({ updateMetadata: false });
    const form = embedPdfMarks(out, source, pageIndex, box);
    if (!form) return null;
    const page = out.addPage([crop.width, crop.height]);
    page.setRotation(from.getRotation());
    page.node.set(PDFName.of("Resources"), out.context.obj({ XObject: { MK: form } }));
    page.node.set(PDFName.of("Contents"), out.context.register(out.context.flateStream("/MK Do")));
    return await out.save({ useObjectStreams: false });
  } catch {
    return null;
  }
}
