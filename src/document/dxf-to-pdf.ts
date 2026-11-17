import { PDFDocument, PDFName, PDFString, StandardFonts, type PDFFont } from "pdf-lib";
import type { DxfText } from "./dxf-geom.ts";
import { readDxf, type DxfPlan, type DxfUnits } from "./dxf-read.ts";
import { printedScalesIn } from "./printed-scale.ts";
import { formatPhysicalScale } from "./scale.ts";
import { dxfPdfText } from "./dxf-pdf-text.ts";
import { layerResourceName, writeOptionalContent } from "./pdf-layers.ts";

/**
 * A DXF floor plan as a one-page vector PDF, so it goes down the same road as
 * an architect's PDF: Faded and Color, opacity, Set scale, the issued set and
 * snapping to the plan's own lines all work on it unchanged.
 *
 * The page is drawn at a standard scale and says so the way AutoCAD's plot to
 * PDF does, in a measure viewport (pdf-measure.ts reads it back): a scale note
 * in the drawing's own words wins when it fits, else the largest architect's
 * scale that fits an ANSI D sheet, else an engineer's scale. Place floor plan
 * then offers the largest standard scale that fits the Viewport, as for a PDF.
 *
 * Each DXF layer is a PDF layer (an optional content group) named like it, all
 * on, as AutoCAD's plot to PDF writes them: Plan layers on the Page panel can
 * then switch the architect's furniture or dimensions off. One marked run per
 * layer, not per shape, so the file stays small.
 */

export type DxfPdf = {
  readonly bytes: Uint8Array;
  /** Paper inches per real inch on the PDF page, and its words ("1/8\" = 1'-0\""). */
  readonly scale: { readonly paperInPerWorldIn: number; readonly label: string; readonly why: "note" | "fits" | "exact" };
  readonly pageIn: { readonly w: number; readonly h: number };
  readonly units: DxfUnits;
  readonly pieces: number;
  readonly texts: number;
  readonly capped: boolean;
  readonly farOff: number;
  /** The PDF layers, one per DXF layer that drew something, as the file names them. */
  readonly layers: readonly string[];
};

/** Printed inches per real inch: an architect's rule, then an engineer's. */
const ARCH = [3, 1.5, 1, 3 / 4, 1 / 2, 3 / 8, 1 / 4, 3 / 16, 1 / 8, 3 / 32, 1 / 16].map((inPerFt) => inPerFt / 12);
const ENGINEER = [10, 20, 30, 40, 50, 60, 80, 100, 200, 300, 400, 500, 600].map((ftPerIn) => 1 / (ftPerIn * 12));
/** ANSI D (36 x 24 in) less an inch all round. */
const SHEET = { long: 34, short: 22 };
const MARGIN_IN = 0.5;
/** PDF pages stop at 200 in a side. */
const MAX_PAGE_IN = 200;
const LINE_PT = 0.5;

export function chooseDxfScale(worldW: number, worldH: number, notes: readonly number[]): DxfPdf["scale"] {
  const long = Math.max(worldW, worldH, 1e-6);
  const short = Math.max(Math.min(worldW, worldH), 1e-6);
  const note = notes[0];
  if (note && long * note + 2 * MARGIN_IN <= MAX_PAGE_IN && long * note >= 1) return { paperInPerWorldIn: note, label: formatPhysicalScale(note), why: "note" };
  for (const s of [...ARCH, ...ENGINEER]) {
    if (long * s <= SHEET.long && short * s <= SHEET.short) return { paperInPerWorldIn: s, label: formatPhysicalScale(s), why: "fits" };
  }
  const s = Math.min(SHEET.long / long, SHEET.short / short);
  return { paperInPerWorldIn: s, label: formatPhysicalScale(s), why: "exact" };
}

const num = (v: number): string => {
  const r = Math.round(v * 100) / 100;
  return Object.is(r, -0) ? "0" : String(r);
};

/** The lines as one content stream: thin, black, round ends. */
function lineOps(paths: DxfPlan["paths"], at: (x: number, y: number) => string): string {
  if (paths.length === 0) return "";
  const out: string[] = [`q 0 0 0 RG ${LINE_PT} w 1 J 1 j`];
  let batch = 0;
  for (const path of paths) {
    out.push(`${at(path.from.x, path.from.y)} m`);
    for (const s of path.segs) out.push(s.c1 && s.c2 ? `${at(s.c1.x, s.c1.y)} ${at(s.c2.x, s.c2.y)} ${at(s.to.x, s.to.y)} c` : `${at(s.to.x, s.to.y)} l`);
    if (path.closed) out.push("h");
    batch += 1;
    if (batch >= 200) {
      out.push("S");
      batch = 0;
    }
  }
  if (batch > 0) out.push("S");
  out.push("Q");
  return out.join("\n");
}

/** Draw a read DXF onto a new PDF. */
export async function dxfPlanToPdf(plan: DxfPlan, title: string): Promise<DxfPdf> {
  const { extents: box, units } = plan;
  const worldW = (box.maxX - box.minX) * units.inchesPerUnit;
  const worldH = (box.maxY - box.minY) * units.inchesPerUnit;
  const scale = chooseDxfScale(worldW, worldH, printedScalesIn(plan.texts.map((t: DxfText) => t.lines.join(" ")).join(" ")));
  const pageIn = { w: worldW * scale.paperInPerWorldIn + 2 * MARGIN_IN, h: worldH * scale.paperInPerWorldIn + 2 * MARGIN_IN };
  const k = scale.paperInPerWorldIn * 72 * units.inchesPerUnit;
  const m = MARGIN_IN * 72;
  const at = (x: number, y: number): string => `${num(m + (x - box.minX) * k)} ${num(m + (y - box.minY) * k)}`;

  const pdf = await PDFDocument.create();
  pdf.setTitle(title);
  pdf.setProducer("Plot");
  const page = pdf.addPage([pageIn.w * 72, pageIn.h * 72]);
  const font: PDFFont = await pdf.embedFont(StandardFonts.Helvetica);
  const fontKey = page.node.newFontDictionary(font.name, font.ref);
  const toPage = (x: number, y: number): [number, number] => [m + (x - box.minX) * k, m + (y - box.minY) * k];
  const layers = plan.layers.length > 0 ? plan.layers : ["0"];
  const on = (layer: string, one: { readonly layer?: string }): boolean => (one.layer ?? "0") === layer;
  const runs = layers.map((layer, index) => {
    const body = [lineOps(plan.paths.filter((p) => on(layer, p)), at), dxfPdfText(plan.texts.filter((t) => on(layer, t)), font, fontKey.toString(), toPage, k)].filter(Boolean).join("\n");
    return `/OC /${layerResourceName(index)} BDC\n${body}\nEMC`;
  });
  const ctx = pdf.context;
  page.node.set(PDFName.of("Contents"), ctx.register(ctx.flateStream(runs.join("\n"))));
  writeOptionalContent(pdf, [{ page, layers }], layers.map((name) => ({ id: name, name })));
  // The scale, as a measure viewport over the drawing (ISO 32000-1, 12.9), in feet.
  const feet = ctx.obj({ Type: "NumberFormat", C: 1 / (72 * scale.paperInPerWorldIn * 12), D: 100 });
  feet.set(PDFName.of("U"), PDFString.of("ft"));
  const measure = ctx.obj({ Type: "Measure", Subtype: "RL", X: [feet], D: [feet] });
  measure.set(PDFName.of("R"), PDFString.of(scale.label));
  const viewport = ctx.obj({ Type: "Viewport", BBox: [m, m, pageIn.w * 72 - m, pageIn.h * 72 - m], Measure: measure });
  viewport.set(PDFName.of("Name"), PDFString.of("Floor plan"));
  page.node.set(PDFName.of("VP"), ctx.obj([viewport]));
  const bytes = await pdf.save({ useObjectStreams: false });
  return { bytes, scale, pageIn, units, pieces: plan.pieces, texts: plan.texts.length, capped: plan.capped, farOff: plan.farOff, layers };
}

/** Read a DXF's bytes (text or binary) and draw it as a one-page PDF. */
export async function dxfToPdf(bytes: Uint8Array, title: string): Promise<DxfPdf> {
  return dxfPlanToPdf(readDxf(bytes), title);
}
