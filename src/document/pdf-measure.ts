import { shownPageBox } from "./pdf-page-box.ts";
import { PDFArray, PDFDict, PDFName, PDFNumber, PDFString, PDFHexString, type PDFDocument, type PDFObject } from "pdf-lib";

/**
 * The scale a PDF stores for measuring, as the PDF standard writes it
 * (ISO 32000-1, 12.9: a page's /VP viewports, each with a /Measure
 * dictionary whose first /X number format turns one point of paper into
 * real units). AutoCAD's plot to PDF and Bluebeam's calibrate write it, so
 * a plan whose scale note is outlined text, or that has none, still says
 * what scale it is. Open PDF Studio reads the same dictionary for its
 * measure tools; this is Plot's own reading of the standard.
 */

export type PdfMeasure = {
  /** Paper inches per real inch, as printed-scale.ts counts a scale (1/8" = 1'-0" is 1/96). */
  readonly paperInPerWorldIn: number;
  /** The viewport's box on the page, in points from the bottom left, as the PDF writes it. */
  readonly bbox: readonly [number, number, number, number];
  /** The PDF's own words for the scale, such as "1 in = 8 ft", when it gives them. */
  readonly ratio: string;
};

/** Real inches in one of a measure's units. Unknown units give null. */
const UNIT_INCHES: Readonly<Record<string, number>> = {
  in: 1,
  inch: 1,
  inches: 1,
  '"': 1,
  ft: 12,
  feet: 12,
  foot: 12,
  "'": 12,
  yd: 36,
  mi: 63360,
  mm: 1 / 25.4,
  cm: 1 / 2.54,
  m: 1 / 0.0254,
  km: 1000 / 0.0254,
};

function text(value: PDFObject | undefined): string {
  return value instanceof PDFString || value instanceof PDFHexString ? value.decodeText() : "";
}

function numbers(value: PDFObject | undefined): number[] {
  return value instanceof PDFArray ? value.asArray().map((item) => (item instanceof PDFNumber ? item.asNumber() : Number.NaN)) : [];
}

/** One viewport's scale, or null when it has no straight-line measure Plot can read. */
export function measureOfViewport(viewport: PDFDict): PdfMeasure | null {
  const lookup = (dict: PDFDict, key: string): PDFObject | undefined => dict.context.lookup(dict.get(PDFName.of(key)));
  const bbox = numbers(lookup(viewport, "BBox"));
  const measure = lookup(viewport, "Measure");
  if (bbox.length !== 4 || bbox.some((value) => !Number.isFinite(value)) || !(measure instanceof PDFDict)) return null;
  const subtype = lookup(measure, "Subtype");
  // RL is a straight-line (rectilinear) measure; GEO is a map's, which has no single scale.
  if (subtype instanceof PDFName && subtype.decodeText() !== "RL") return null;
  const x = lookup(measure, "X");
  const first = x instanceof PDFArray ? measure.context.lookup(x.get(0)) : undefined;
  if (!(first instanceof PDFDict)) return null;
  const factor = lookup(first, "C");
  const unit = text(lookup(first, "U")).trim().toLowerCase().replace(/\.$/, "");
  const inches = UNIT_INCHES[unit];
  const perPoint = factor instanceof PDFNumber ? factor.asNumber() : Number.NaN;
  if (!inches || !(perPoint > 0) || !Number.isFinite(perPoint)) return null;
  // One point of paper is 1/72 in, and it measures perPoint units in the building.
  const paperInPerWorldIn = 1 / 72 / (perPoint * inches);
  if (!(paperInPerWorldIn > 0) || !Number.isFinite(paperInPerWorldIn)) return null;
  const [x0, y0, x1, y1] = bbox as [number, number, number, number];
  return { paperInPerWorldIn, bbox: [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)], ratio: text(lookup(measure, "R")).trim() };
}

/**
 * The page's main measured viewport: the biggest, when it covers at least a
 * fifth of the page. A small detail box at another scale does not speak for
 * the floor plan around it. Null when the page stores no measure.
 */
export function pageMeasure(pdf: PDFDocument, pageIndex: number): PdfMeasure | null {
  const page = pdf.getPages()[pageIndex];
  if (!page) return null;
  const vp = page.node.lookup(PDFName.of("VP"));
  if (!(vp instanceof PDFArray)) return null;
  const found = vp
    .asArray()
    .map((item) => pdf.context.lookup(item))
    .filter((item): item is PDFDict => item instanceof PDFDict)
    .map(measureOfViewport)
    .filter((item): item is PdfMeasure => item !== null);
  const area = (m: PdfMeasure): number => (m.bbox[2] - m.bbox[0]) * (m.bbox[3] - m.bbox[1]);
  const best = found.sort((a, b) => area(b) - area(a))[0];
  const { width, height } = shownPageBox(page);
  return best && area(best) >= width * height * 0.2 ? best : null;
}

/** Files bigger than this are not opened a second time just for the measure: the scale note in the text still counts. */
const MEASURE_MAX_BYTES = 80 * 1024 * 1024;

/** The stored measure of one page (0-based) of a PDF's bytes; null when it has none or can't be read. */
export async function pdfBytesMeasure(bytes: Uint8Array, pageIndex: number): Promise<PdfMeasure | null> {
  if (bytes.length > MEASURE_MAX_BYTES) return null;
  try {
    const { loadBroughtPdf } = await import("./pdf-unlock.ts");
    return pageMeasure(await loadBroughtPdf(bytes), pageIndex);
  } catch {
    return null;
  }
}
