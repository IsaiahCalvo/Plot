import { PDFDict, PDFDocument, PDFName, PDFRef } from "pdf-lib";
import { decodeUnderlayBytes, type Underlay } from "./underlay.ts";
import { ARCH_D_HEIGHT_PT, n, PT_PER_IN, type PdfPageBuilder } from "./pdf-write.ts";
import { FADED_DISPLAY, type UnderlayDisplay } from "./underlay-display.ts";

/**
 * A PDF Underlay printed as vector artwork. pdf-lib (MIT) copies the placed
 * page into a Form XObject; the Issue page draws it with `Do` under the
 * Shapes, Devices and Notes, clipped to the Viewport, then, when the Underlay
 * is Faded, tones it to Underlay Grey with two blend fills (see
 * `drawPdfUnderlay`). Colour prints the page as drawn.
 */

export type PdfUnderlaySource = {
  readonly doc: PDFDocument;
  readonly pageIndex: number;
  /** The page's view box (CropBox inside MediaBox), what pdf.js shows. */
  readonly box: { readonly left: number; readonly bottom: number; readonly right: number; readonly top: number };
  readonly rotation: 0 | 90 | 180 | 270;
};

/** One Form XObject a built Issue page names and still needs attached. */
export type PdfUnderlayUse = {
  readonly name: string;
  readonly source: PdfUnderlaySource;
};

export const UNDERLAY_FORM_NAME = "UL1";
const SAT_GS = "ULsat";
const SCREEN_GS = "ULscr";
const RESET_GS = "ULreset";

/**
 * Screen blend with colour S maps a channel c to `1 - (1 - S)(1 - c)`. With
 * `S = 1 - 0.55 * (1 - grey)` that is the screen's Underlay tone exactly:
 * black lands on #7B8290 at 55% over the paper, white stays white.
 */
const UNDERLAY_SCREEN_RGB = [0x7b, 0x82, 0x90].map((value) => 1 - 0.55 * (1 - value / 255));

function numberAt(values: readonly number[] | undefined, index: number, fallback: number): number {
  const value = values?.[index];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function boxOf(array: { asArray(): unknown[] } | undefined, doc: PDFDocument): number[] | undefined {
  if (!array) {
    return undefined;
  }
  return array.asArray().map((item) => {
    const looked = item instanceof PDFRef ? doc.context.lookup(item) : item;
    const value = (looked as { asNumber?: () => number } | undefined)?.asNumber?.();
    return typeof value === "number" ? value : Number.NaN;
  });
}

/**
 * Loads the Underlay's source PDF and finds the placed page. Returns null for
 * an encrypted, broken or empty file so Issue falls back to the labelled box.
 */
export async function loadPdfUnderlay(underlay: Underlay): Promise<PdfUnderlaySource | null> {
  if (underlay.source.kind !== "pdf") {
    return null;
  }
  try {
    const bytes = decodeUnderlayBytes(underlay.source.bytesBase64);
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    const pageIndex = Math.min(Math.max(1, Math.round(underlay.source.page || 1)), doc.getPageCount()) - 1;
    if (pageIndex < 0) {
      return null;
    }
    const page = doc.getPage(pageIndex);
    const media = boxOf(page.node.MediaBox(), doc);
    const crop = boxOf(page.node.CropBox(), doc) ?? media;
    const mx0 = Math.min(numberAt(media, 0, 0), numberAt(media, 2, 612));
    const my0 = Math.min(numberAt(media, 1, 0), numberAt(media, 3, 792));
    const mx1 = Math.max(numberAt(media, 0, 0), numberAt(media, 2, 612));
    const my1 = Math.max(numberAt(media, 1, 0), numberAt(media, 3, 792));
    const cx0 = Math.min(numberAt(crop, 0, mx0), numberAt(crop, 2, mx1));
    const cy0 = Math.min(numberAt(crop, 1, my0), numberAt(crop, 3, my1));
    const cx1 = Math.max(numberAt(crop, 0, mx0), numberAt(crop, 2, mx1));
    const cy1 = Math.max(numberAt(crop, 1, my0), numberAt(crop, 3, my1));
    const box = {
      left: Math.max(mx0, cx0),
      bottom: Math.max(my0, cy0),
      right: Math.min(mx1, cx1),
      top: Math.min(my1, cy1),
    };
    if (!(box.right > box.left && box.top > box.bottom)) {
      return null;
    }
    // Copy the page into a scratch file now, so a page pdf-lib cannot embed
    // (no content, an unknown stream filter) prints the labelled box instead.
    const scratch = await PDFDocument.create({ updateMetadata: false });
    await (await scratch.embedPage(page, { ...box })).embed();
    const angle = ((Math.round(page.getRotation().angle / 90) * 90) % 360 + 360) % 360;
    return { doc, pageIndex, box, rotation: angle as PdfUnderlaySource["rotation"] };
  } catch {
    return null;
  }
}

function fine(value: number): string {
  const text = value.toFixed(6).replace(/\.?0+$/, "");
  return text === "-0" ? "0" : text;
}

type RectIn = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

function rePt(rect: RectIn): string {
  const x = rect.x * PT_PER_IN;
  const y = ARCH_D_HEIGHT_PT - (rect.y + rect.h) * PT_PER_IN;
  return `${n(x)} ${n(y)} ${n(rect.w * PT_PER_IN)} ${n(rect.h * PT_PER_IN)} re`;
}

/** Form space (the view box at the origin) onto the placed box, honouring /Rotate. */
export function underlayFormMatrix(source: PdfUnderlaySource, place: RectIn): number[] {
  const w = source.box.right - source.box.left;
  const h = source.box.top - source.box.bottom;
  const turned = source.rotation === 90 || source.rotation === 270;
  const sx = (place.w * PT_PER_IN) / (turned ? h : w);
  const sy = (place.h * PT_PER_IN) / (turned ? w : h);
  const base: Record<PdfUnderlaySource["rotation"], readonly number[]> = {
    0: [1, 0, 0, 1, 0, 0],
    90: [0, -1, 1, 0, 0, w],
    180: [-1, 0, 0, -1, w, h],
    270: [0, 1, -1, 0, h, 0],
  };
  const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = base[source.rotation];
  const x0 = place.x * PT_PER_IN;
  const y0 = ARCH_D_HEIGHT_PT - (place.y + place.h) * PT_PER_IN;
  return [sx * a, sy * b, sx * c, sy * d, sx * e + x0, sy * f + y0];
}

/**
 * Draws the placed page clipped to the Viewport, then tones it: a Saturation
 * blend with grey drops colour (the screen's matrix works on darkness only)
 * and a Screen blend lifts black to Underlay Grey. Both only touch the page
 * box inside the Viewport, where the paper under the plan is white.
 */
export function drawPdfUnderlay(
  page: PdfPageBuilder,
  source: PdfUnderlaySource,
  view: RectIn,
  place: RectIn,
  display: UnderlayDisplay = FADED_DISPLAY,
): PdfUnderlayUse {
  // Six decimals: a plan 3,000 pt wide scaled by 0.776 would drift half a
  // point across the sheet at the three decimals the rest of the page uses.
  const matrix = underlayFormMatrix(source, place).map((value) => fine(value)).join(" ");
  const [r, g, b] = UNDERLAY_SCREEN_RGB.map((value) => n(value));
  page.raw(
    [
      "q",
      `${rePt(view)} W n`,
      `${matrix} cm`,
      // A page's content starts from the default graphics state; the title
      // block's colours, line style and text state must not leak into it.
      `/${RESET_GS} gs 0 g 0 G 1 w 0 J 0 j 10 M [] 0 d`,
      "0 Tc 0 Tw 100 Tz 0 TL 0 Tr 0 Ts",
      `/${UNDERLAY_FORM_NAME} Do`,
      "Q",
      // Colour shows the page as drawn; Faded tones it to Underlay Grey.
      ...(display.tone === "colour"
        ? []
        : [
            "q",
            `${rePt(view)} W n`,
            `${rePt(place)} W n`,
            `/${SAT_GS} gs 0.5 0.5 0.5 rg`,
            `${rePt(place)} f`,
            `/${SCREEN_GS} gs ${r} ${g} ${b} rg`,
            `${rePt(place)} f`,
            "Q",
          ]),
    ].join("\n"),
  );
  return { name: UNDERLAY_FORM_NAME, source };
}

/**
 * Attaches each page's Underlay Form XObject and blend states to the built
 * Issue PDF. pdf-lib rewrites the file only when a PDF Underlay prints, and
 * leaves every page's own content stream as it was.
 */
export async function attachPdfUnderlays(
  bytes: Uint8Array,
  uses: readonly (PdfUnderlayUse | null)[],
): Promise<Uint8Array> {
  if (uses.every((use) => use === null)) {
    return bytes;
  }
  const out = await PDFDocument.load(bytes, { updateMetadata: false });
  const pages = out.getPages();
  for (let index = 0; index < uses.length; index += 1) {
    const use = uses[index];
    const page = pages[index];
    if (!use || !page) {
      continue;
    }
    const source = use.source.doc.getPage(use.source.pageIndex);
    const embedded = await out.embedPage(source, { ...use.source.box });
    const resources = page.node.Resources() ?? out.context.obj({});
    page.node.set(PDFName.of("Resources"), resources);
    const xobjects = resources.lookupMaybe(PDFName.of("XObject"), PDFDict) ?? out.context.obj({});
    xobjects.set(PDFName.of(use.name), embedded.ref);
    resources.set(PDFName.of("XObject"), xobjects);
    const states = resources.lookupMaybe(PDFName.of("ExtGState"), PDFDict) ?? out.context.obj({});
    states.set(
      PDFName.of(RESET_GS),
      out.context.obj({ Type: "ExtGState", BM: "Normal", CA: 1, ca: 1, SMask: "None", SA: false }),
    );
    states.set(PDFName.of(SAT_GS), out.context.obj({ Type: "ExtGState", BM: "Saturation" }));
    states.set(PDFName.of(SCREEN_GS), out.context.obj({ Type: "ExtGState", BM: "Screen" }));
    resources.set(PDFName.of("ExtGState"), states);
  }
  return out.save({ useObjectStreams: false });
}
