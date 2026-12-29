import { loadBroughtPdf } from "./pdf-unlock.ts";
import { decodePDFRawStream, PDFArray, PDFDict, PDFDocument, PDFEmbeddedPage, PDFHexString, PDFName, PDFObjectCopier, PDFPageEmbedder, PDFPageLeaf, PDFRawStream, PDFRef, PDFStream, PDFString } from "pdf-lib";
import { countPdfMarks, embedPdfMarks } from "./pdf-marks.ts";
import { dropTextOutside, type KeepBox } from "./pdf-text-crop.ts";
import { hideDrawnMarks } from "./pdf-drawn-marks.ts";
import { keepOwnPictures } from "./pdf-page-own.ts";
import { planMarksOff } from "./plan-marks.ts";
import { isLoadFailure } from "../shell/load-failure.ts";
import { planLayersOff } from "./plan-layers.ts";
import { turnPdfLayersOff } from "./pdf-plan-layers.ts";
import { wipeBakedMarks } from "./pdf-baked-marks.ts";
import { decodeUnderlayBytes, type Underlay } from "./underlay.ts";
import { ARCH_D_HEIGHT_PT, n, PT_PER_IN, type PdfPageBuilder } from "./pdf-write.ts";
import { FADED_DISPLAY, UNDERLAY_PHOTO_LIFT, UNDERLAY_PHOTO_MUTE, clampUnderlayWeight, underlayLevelsOf, underlayWeightOffsets, type UnderlayDisplay } from "./underlay-display.ts";

/**
 * A PDF Underlay printed as vector artwork. pdf-lib (MIT) copies the placed
 * page into a Form XObject; the Issue page draws it with `Do` under the
 * Shapes, Devices and Notes, clipped to the Viewport, then, when the Underlay
 * is Faded, tones it to Underlay Gray with two blend fills (see
 * `drawPdfUnderlay`). Color prints the page as drawn.
 */

export type PdfUnderlaySource = {
  readonly doc: PDFDocument;
  readonly pageIndex: number;
  /** The page's view box (CropBox inside MediaBox), what pdf.js shows. */
  readonly box: { readonly left: number; readonly bottom: number; readonly right: number; readonly top: number };
  readonly rotation: 0 | 90 | 180 | 270;
  /** How many customer marks (PDF annotations a viewer shows) the page carries (pdf-marks.ts). */
  readonly marks?: number;
};

/** One Form XObject a built Issue page names and still needs attached. */
export type PdfUnderlayUse = {
  readonly name: string;
  readonly source: PdfUnderlaySource;
  /** The page is drawn more than once with a Darken blend (added line weight), so its form must blend as one picture. */
  readonly bold?: true;
  /** A cropped plan: the part of the page that shows, in the page's own space. Words wholly outside it leave the text layer. */
  readonly keep?: KeepBox;
  /** The page's customer marks are drawn too, as their own form (`drawPdfMarks`). */
  readonly marks?: true;
};

/**
 * The part of the page that `seen` (paper inches) shows when the page is placed in `place`, in the page's
 * own space: the placing matrix run backwards, so a turned page reads right too.
 */
export function underlayKeepBox(source: PdfUnderlaySource, place: RectIn, seen: RectIn): KeepBox | null {
  const [a = 1, b = 0, c = 0, d = 1, e = 0, f = 0] = underlayFormMatrix(source, place);
  const det = a * d - b * c;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-12) return null;
  const back = (xIn: number, yIn: number): { x: number; y: number } => {
    const x = xIn * PT_PER_IN - e;
    const y = ARCH_D_HEIGHT_PT - yIn * PT_PER_IN - f;
    return { x: (d * x - c * y) / det + source.box.left, y: (-b * x + a * y) / det + source.box.bottom };
  };
  const corners = [back(seen.x, seen.y), back(seen.x + seen.w, seen.y), back(seen.x + seen.w, seen.y + seen.h), back(seen.x, seen.y + seen.h)];
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  if (![...xs, ...ys].every(Number.isFinite)) return null;
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

/** The embedded page's content with the words its crop hides taken out (pdf-text-crop.ts); left as it was on any doubt. */
function cropFormText(out: PDFDocument, ref: PDFRef, keep: KeepBox): void {
  try {
    const form = out.context.lookup(ref);
    if (!(form instanceof PDFRawStream)) return;
    const was = decodePDFRawStream(form).decode();
    const next = dropTextOutside(was, keep);
    if (!next || next === was) return;
    const made = out.context.flateStream(next);
    for (const [key, value] of form.dict.entries()) {
      if (key.asString() !== "/Length" && key.asString() !== "/Filter" && key.asString() !== "/DecodeParms") made.dict.set(key, value);
    }
    out.context.assign(ref, made);
  } catch {
    // The page prints as it was.
  }
}

export const UNDERLAY_FORM_NAME = "UL1";
export const MARKS_FORM_NAME = "ULM1";
const SAT_GS = "ULsat";
const SCREEN_GS = "ULscr";
const BURN_GS = "ULburn";
const MUTE_GS = "ULmute";
const DARK_GS = "ULdark";
export const RESET_GS = "ULreset";

/**
 * Screen blend with color S maps a channel c to `1 - (1 - S)(1 - c)`. With
 * `S = 1 - 0.55 * (1 - gray)` that is the screen's Underlay tone exactly:
 * black lands on #7B8290 at 55% over the paper, white stays white.
 */
export const UNDERLAY_SCREEN_RGB: readonly number[] = [0x7b, 0x82, 0x90].map((value) => 1 - 0.55 * (1 - value / 255));

/**
 * The levels stretch as one more blend fill, between the two: Color Burn with
 * gray `1 - levels` maps a channel c to `max(0, (c - levels) / (1 - levels))`,
 * so the plan's own line tone lands on black and white stays white
 * (underlay-display.ts `stretchLuma`). It runs on the gray the Saturation fill
 * left, which is each pixel's lightness, as on the desk.
 */
export function underlayBurnGray(display: UnderlayDisplay): number | null {
  const levels = underlayLevelsOf(display);
  return levels > 0 ? 1 - levels : null;
}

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
 * a broken or empty file, or one that needs a password, so Issue falls back to the labeled box.
 */
export async function loadPdfUnderlay(underlay: Underlay): Promise<PdfUnderlaySource | null> {
  if (underlay.source.kind !== "pdf") {
    return null;
  }
  try {
    const bytes = decodeUnderlayBytes(underlay.source.bytesBase64);
    const doc = await loadBroughtPdf(bytes);
    const pageIndex = Math.min(Math.max(1, Math.round(underlay.source.page || 1)), doc.getPageCount()) - 1;
    if (pageIndex < 0) {
      return null;
    }
    // The Plan marks Layer off: the old set's marks leave the page before it is copied (pdf-drawn-marks.ts).
    // Marks baked into the floor plan picture's own pixels go too (pdf-baked-marks.ts, blind test 02 round 2 gap 3).
    if (planMarksOff(underlay) && hideDrawnMarks(doc, pageIndex).picture) await wipeBakedMarks(doc, pageIndex);
    // Plan layers he switched off start off in this copy, so the set hides them as it hides the file's own (hiddenLayerNames).
    turnPdfLayersOff(doc, planLayersOff(underlay));
    const page = doc.getPage(pageIndex);
    keepOwnPictures(doc, page);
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
    // (no content, an unknown stream filter) prints the labeled box instead.
    const scratch = await PDFDocument.create({ updateMetadata: false });
    await (await scratch.embedPage(page, { ...box })).embed();
    const angle = ((Math.round(page.getRotation().angle / 90) * 90) % 360 + 360) % 360;
    const marks = countPdfMarks(doc, pageIndex);
    return { doc, pageIndex, box, rotation: angle as PdfUnderlaySource["rotation"], ...(marks > 0 ? { marks } : {}) };
  } catch (error) {
    // The part that opens a locked plan did not load: the export stops and says so, never a set with an empty box.
    if (error instanceof Error && isLoadFailure(error.message)) throw error;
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

/** Form space (the view box at the origin) onto the placed box, honoring /Rotate. */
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
 * The page's customer marks over the placed plan, clipped as the plan is and in their own colors: they are
 * drawn after the plan's tone, so a Faded plan leaves a red dot red. Draws nothing when the page has none.
 */
export function drawPdfMarks(page: PdfPageBuilder, source: PdfUnderlaySource, view: RectIn, place: RectIn): boolean {
  if (!source.marks) return false;
  page.raw(
    [
      "q",
      `${rePt(view)} W n`,
      `${underlayFormMatrix(source, place).map((value) => fine(value)).join(" ")} cm`,
      `/${RESET_GS} gs 0 g 0 G 1 w 0 J 0 j 10 M [] 0 d`,
      "0 Tc 0 Tw 100 Tz 0 TL 0 Tr 0 Ts",
      `/${MARKS_FORM_NAME} Do`,
      "Q",
    ].join("\n"),
  );
  return true;
}

/**
 * Draws the placed page clipped to the Viewport, then tones it: a Saturation
 * blend with gray drops color (the screen's matrix works on darkness only),
 * a Color Burn stretches the levels when the plan has any, and a Screen blend
 * lifts black to Underlay Gray. Both only touch the page
 * box inside the Viewport, where the paper under the plan is white.
 */
export function drawPdfUnderlay(
  page: PdfPageBuilder,
  source: PdfUnderlaySource,
  view: RectIn,
  place: RectIn,
  display: UnderlayDisplay = FADED_DISPLAY,
): PdfUnderlayUse {
  const weight = clampUnderlayWeight(display.weight);
  // Six decimals: a plan 3,000 pt wide scaled by 0.776 would drift half a
  // point across the sheet at the three decimals the rest of the page uses.
  const form = underlayFormMatrix(source, place);
  const matrix = form.map((value) => fine(value)).join(" ");
  // Added line weight: the page again, half the weight to each side, keeping the darkest. A line grows by the
  // weight and white stays white. The form is made an isolated group (attachPdfUnderlays), so each copy darkens
  // as one finished picture and a white fill inside the plan still hides what it covers.
  const again = underlayWeightOffsets(weight).flatMap(([dx, dy]) => [
    "q",
    `${rePt(view)} W n`,
    `${form.map((value, index) => fine(value + (index === 4 ? dx : index === 5 ? dy : 0))).join(" ")} cm`,
    `/${RESET_GS} gs 0 g 0 G 1 w 0 J 0 j 10 M [] 0 d`,
    "0 Tc 0 Tw 100 Tz 0 TL 0 Tr 0 Ts",
    `/${DARK_GS} gs`,
    `/${UNDERLAY_FORM_NAME} Do`,
    "Q",
  ]);
  const [r, g, b] = UNDERLAY_SCREEN_RGB.map((value) => n(value));
  const burn = underlayBurnGray(display);
  page.raw(
    [
      "q",
      `${rePt(view)} W n`,
      `${matrix} cm`,
      // A page's content starts from the default graphics state; the title
      // block's colors, line style and text state must not leak into it.
      `/${RESET_GS} gs 0 g 0 G 1 w 0 J 0 j 10 M [] 0 d`,
      "0 Tc 0 Tw 100 Tz 0 TL 0 Tr 0 Ts",
      `/${UNDERLAY_FORM_NAME} Do`,
      "Q",
      ...again,
      // Color shows the page as drawn; Faded tones it to Underlay Gray.
      ...(display.tone === "color"
        ? []
        : display.tone === "photo"
          ? [
              // Photo: part of the color goes to gray, then black lifts to mid gray; the lights and darks stay apart.
              "q",
              `${rePt(view)} W n`,
              `${rePt(place)} W n`,
              `/${MUTE_GS} gs 0.5 g`,
              `${rePt(place)} f`,
              `/${SCREEN_GS} gs ${n(UNDERLAY_PHOTO_LIFT)} g`,
              `${rePt(place)} f`,
              "Q",
            ]
          : [
            "q",
            `${rePt(view)} W n`,
            `${rePt(place)} W n`,
            `/${SAT_GS} gs 0.5 0.5 0.5 rg`,
            `${rePt(place)} f`,
            ...(burn === null ? [] : [`/${BURN_GS} gs ${n(burn)} g`, `${rePt(place)} f`]),
            `/${SCREEN_GS} gs ${r} ${g} ${b} rg`,
            `${rePt(place)} f`,
            "Q",
          ]),
    ].join("\n"),
  );
  return { name: UNDERLAY_FORM_NAME, source, ...(again.length ? { bold: true as const } : {}) };
}

/** An optional content group's name: a text string, literal or hex, or a name from a loose writer. */
export function layerName(dict: PDFDict | undefined): string | null {
  const name = dict?.get(PDFName.of("Name"));
  const value = name instanceof PDFRef ? dict?.context.lookup(name) : name;
  if (value instanceof PDFString || value instanceof PDFHexString) return value.decodeText();
  if (value instanceof PDFName) return value.decodeText();
  return null;
}

/** The refs in a dictionary entry that holds one ref or an array of them. */
export function refsAt(dict: PDFDict, key: string): PDFRef[] {
  const value = dict.get(PDFName.of(key));
  if (value instanceof PDFRef) return [value];
  const array = value instanceof PDFArray ? value : dict.lookupMaybe(PDFName.of(key), PDFArray);
  return array ? array.asArray().filter((item): item is PDFRef => item instanceof PDFRef) : [];
}

/**
 * The layers the plan's own file starts hidden: an architect sends a PDF with
 * his furniture or a consultant's tags turned off, and the desk (pdf.js) honors
 * that. Names only, and only a name every group bearing it is off for, since the
 * page is copied into another file. Schneider comparison, 2026-10-22.
 */
export function hiddenLayerNames(doc: PDFDocument): Set<string> {
  const props = doc.catalog.lookupMaybe(PDFName.of("OCProperties"), PDFDict);
  const view = props?.lookupMaybe(PDFName.of("D"), PDFDict);
  if (!props || !view) return new Set();
  const all = refsAt(props, "OCGs");
  const key = (ref: PDFRef): string => ref.toString();
  const baseOff = view.lookupMaybe(PDFName.of("BaseState"), PDFName)?.asString() === "/OFF";
  const on = new Set(refsAt(view, "ON").map(key));
  const offList = new Set(refsAt(view, "OFF").map(key));
  const isOff = (ref: PDFRef): boolean => (baseOff ? !on.has(key(ref)) : offList.has(key(ref)));
  const off = new Set<string>();
  const shown = new Set<string>();
  for (const ref of all) {
    const name = layerName(doc.context.lookupMaybe(ref, PDFDict));
    if (name === null) continue;
    (isOff(ref) ? off : shown).add(name);
  }
  for (const name of shown) off.delete(name);
  return off;
}

/** Every optional content group the copied page's content can name, through forms and membership dicts. */
export function layersUnder(out: PDFDocument, ref: PDFRef): Map<string, PDFRef> {
  const found = new Map<string, PDFRef>();
  const seen = new Set<string>();
  const visitGroup = (groupRef: PDFRef): void => {
    if (seen.has(groupRef.toString())) return;
    seen.add(groupRef.toString());
    const dict = out.context.lookupMaybe(groupRef, PDFDict);
    if (!dict) return;
    const type = dict.lookupMaybe(PDFName.of("Type"), PDFName)?.asString();
    if (type === "/OCMD") {
      for (const inner of refsAt(dict, "OCGs")) visitGroup(inner);
      return;
    }
    if (type === "/OCG") found.set(groupRef.toString(), groupRef);
  };
  const visitForm = (formRef: PDFRef): void => {
    if (seen.has(formRef.toString())) return;
    seen.add(formRef.toString());
    const form = out.context.lookup(formRef);
    const dict = form instanceof PDFStream ? form.dict : form instanceof PDFDict ? form : undefined;
    if (!dict) return;
    const ownGroup = dict.get(PDFName.of("OC"));
    if (ownGroup instanceof PDFRef) visitGroup(ownGroup);
    // A page of a set often takes its resources from the page tree above it.
    const resources = dict instanceof PDFPageLeaf ? dict.Resources() : dict.lookupMaybe(PDFName.of("Resources"), PDFDict);
    const properties = resources?.lookupMaybe(PDFName.of("Properties"), PDFDict);
    for (const [, value] of properties?.entries() ?? []) if (value instanceof PDFRef) visitGroup(value);
    const xobjects = resources?.lookupMaybe(PDFName.of("XObject"), PDFDict);
    for (const [, value] of xobjects?.entries() ?? []) if (value instanceof PDFRef) visitForm(value);
  };
  visitForm(ref);
  return found;
}

/**
 * Keeps the plan's hidden layers hidden on the issued set: the copied groups
 * join the file's optional content, off, and out of the reader's layer list
 * (no Order entry), so the set prints what the desk shows.
 */
function hideCopiedLayers(out: PDFDocument, formRef: PDFRef, hidden: ReadonlySet<string>): void {
  if (hidden.size === 0) return;
  const refs = [...layersUnder(out, formRef).values()].filter((ref) => hidden.has(layerName(out.context.lookupMaybe(ref, PDFDict)) ?? ""));
  if (refs.length === 0) return;
  const context = out.context;
  let props = out.catalog.lookupMaybe(PDFName.of("OCProperties"), PDFDict);
  if (!props) {
    props = context.obj({ OCGs: [], D: { Order: [], OFF: [] } });
    out.catalog.set(PDFName.of("OCProperties"), props);
  }
  const groups = props.lookupMaybe(PDFName.of("OCGs"), PDFArray) ?? context.obj([]);
  props.set(PDFName.of("OCGs"), groups);
  const view = props.lookupMaybe(PDFName.of("D"), PDFDict) ?? context.obj({});
  props.set(PDFName.of("D"), view);
  const off = view.lookupMaybe(PDFName.of("OFF"), PDFArray) ?? context.obj([]);
  view.set(PDFName.of("OFF"), off);
  const listed = new Set(groups.asArray().map((item) => item.toString()));
  const offed = new Set(off.asArray().map((item) => item.toString()));
  for (const ref of refs) {
    if (!listed.has(ref.toString())) groups.push(ref);
    if (!offed.has(ref.toString())) off.push(ref);
  }
}

/**
 * Embeds a plan page as a Form XObject, copying each source page into the set once: every Sheet that shows the same
 * page (Mt Holly's Folwell plan and its garage inset, cropped from one page of EDC's design) gets its own form, clip
 * and text crop, but all of them name one copy of the page's pictures and fonts. pdf-lib's `embedPage` copied the
 * page again each time, so the set carried each of the page's photos once per Sheet (KAL-709, gap 18).
 */
function sharedPageEmbedder(out: PDFDocument): (source: PdfUnderlaySource) => Promise<PDFEmbeddedPage> {
  const copiers = new Map<PDFDocument, PDFObjectCopier>();
  const copies = new Map<PDFDocument, Map<number, PDFPageLeaf>>();
  return async (source) => {
    let copier = copiers.get(source.doc);
    if (!copier) {
      copier = PDFObjectCopier.for(source.doc.context, out.context);
      copiers.set(source.doc, copier);
    }
    const byPage = copies.get(source.doc) ?? new Map<number, PDFPageLeaf>();
    copies.set(source.doc, byPage);
    let leaf = byPage.get(source.pageIndex);
    if (!leaf) {
      leaf = copier.copy(source.doc.getPage(source.pageIndex).node);
      byPage.set(source.pageIndex, leaf);
    }
    const embedded = PDFEmbeddedPage.of(out.context.nextRef(), out, await PDFPageEmbedder.for(leaf, { ...source.box }));
    await embedded.embed();
    return embedded;
  };
}

const sameBytes = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((byte, i) => byte === b[i]);
/** What makes two pictures draw the same. Interpolate is a hint (EDC's page sets it, Plot's copy does not), so it is left out. */
const PICTURE_KEYS = ["Width", "Height", "ColorSpace", "BitsPerComponent", "Filter", "DecodeParms", "Decode", "SMask", "Mask", "ImageMask", "Intent"];

/**
 * One copy of each picture in the set. A photo placed beside the plan is often on the plan's own page too, clipped
 * out of view: Mt Holly's closet photos and aerials went in twice, 1.1 MB (KAL-709, gap 18). Every name of a second,
 * identical picture (same bytes, drawn the same) is pointed at the first, and the second leaves the file.
 */
function shareSamePictures(out: PDFDocument): void {
  const context = out.context;
  const kept = new Map<string, [PDFRef, PDFRawStream][]>();
  const swap = new Map<string, PDFRef>();
  const gone: PDFRef[] = [];
  const image = PDFName.of("Image");
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (!(object instanceof PDFRawStream) || object.dict.get(PDFName.of("Subtype")) !== image) continue;
    const key = `${object.contents.length}:${PICTURE_KEYS.map((name) => object.dict.get(PDFName.of(name))?.toString() ?? "").join("|")}`;
    const group = kept.get(key) ?? [];
    kept.set(key, group);
    const twin = group.find(([, other]) => sameBytes(other.contents, object.contents));
    if (twin) {
      swap.set(ref.toString(), twin[0]);
      gone.push(ref);
    } else group.push([ref, object]);
  }
  if (swap.size === 0) return;
  const walk = (value: unknown): void => {
    if (value instanceof PDFDict) {
      for (const [key, item] of value.entries()) {
        const to = item instanceof PDFRef ? swap.get(item.toString()) : undefined;
        if (to) value.set(key, to);
        else walk(item);
      }
    } else if (value instanceof PDFArray) {
      for (let i = 0; i < value.size(); i += 1) {
        const item = value.get(i);
        const to = item instanceof PDFRef ? swap.get(item.toString()) : undefined;
        if (to) value.set(i, to);
        else walk(item);
      }
    } else if (value instanceof PDFStream) {
      walk(value.dict);
    }
  };
  for (const [, object] of context.enumerateIndirectObjects()) walk(object);
  for (const ref of gone) context.delete(ref);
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
  const embedPage = sharedPageEmbedder(out);
  for (let index = 0; index < uses.length; index += 1) {
    const use = uses[index];
    const page = pages[index];
    if (!use || !page) {
      continue;
    }
    const embedded = await embedPage(use.source);
    const hidden = hiddenLayerNames(use.source.doc);
    if (use.keep) cropFormText(out, embedded.ref, use.keep);
    if (hidden.size > 0) {
      hideCopiedLayers(out, embedded.ref, hidden);
    }
    if (use.bold) {
      const form = out.context.lookup(embedded.ref);
      const dict = form instanceof PDFStream ? form.dict : null;
      dict?.set(PDFName.of("Group"), out.context.obj({ Type: "Group", S: "Transparency", I: true, CS: "DeviceRGB" }));
    }
    const resources = page.node.Resources() ?? out.context.obj({});
    page.node.set(PDFName.of("Resources"), resources);
    const xobjects = resources.lookupMaybe(PDFName.of("XObject"), PDFDict) ?? out.context.obj({});
    xobjects.set(PDFName.of(use.name), embedded.ref);
    const marks = use.marks ? embedPdfMarks(out, use.source.doc, use.source.pageIndex, use.source.box) : null;
    if (marks) xobjects.set(PDFName.of(MARKS_FORM_NAME), marks);
    resources.set(PDFName.of("XObject"), xobjects);
    const states = resources.lookupMaybe(PDFName.of("ExtGState"), PDFDict) ?? out.context.obj({});
    states.set(
      PDFName.of(RESET_GS),
      out.context.obj({ Type: "ExtGState", BM: "Normal", CA: 1, ca: 1, SMask: "None", SA: false }),
    );
    states.set(PDFName.of(SAT_GS), out.context.obj({ Type: "ExtGState", BM: "Saturation" }));
    states.set(PDFName.of(MUTE_GS), out.context.obj({ Type: "ExtGState", BM: "Saturation", ca: UNDERLAY_PHOTO_MUTE }));
    states.set(PDFName.of(SCREEN_GS), out.context.obj({ Type: "ExtGState", BM: "Screen", ca: 1 }));
    states.set(PDFName.of(BURN_GS), out.context.obj({ Type: "ExtGState", BM: "ColorBurn" }));
    if (use.bold) states.set(PDFName.of(DARK_GS), out.context.obj({ Type: "ExtGState", BM: "Darken" }));
    resources.set(PDFName.of("ExtGState"), states);
  }
  shareSamePictures(out);
  return out.save({ useObjectStreams: false });
}
