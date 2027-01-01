import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { deviceSuiteId, isJobMediaPath, findBlock, findCategory, type Device, type FieldEvidence, type FieldTaken, type JobAttachment } from "./device.ts";
import type { KvjobMarkup } from "./field-changes.ts";
import { deviceInkLayer, isLayerHidden, LAYER_FIELD_MARKS, LAYER_VIEW_CONES } from "./layers.ts";
import { boxTurnCorners, shapeTurnDeg, type Point, type Shape } from "./shapes.ts";
import { isWords } from "./cloud-border.ts";
import { withLockedCopies, withSheets } from "./recipes/page-state.ts";
import { decodeUnderlayBytes, pageAsItCame } from "./underlay.ts";
import { floorAreaAt } from "./floor-areas.ts";
import { floorLabel } from "./floor-label.ts";
import { factsTaken, type FieldFacts, isFieldPicture, markChangedHere, markTaken } from "./field-mark-memory.ts";
import { sharedFloor } from "./walk-places.ts";
import type { PlotDocument } from "./model.ts";
import { copyPageKeepingLayers } from "./pdf-plan-layers.ts";
import { ARCH_D_HEIGHT_IN, ARCH_D_WIDTH_IN, PT_PER_IN } from "./pdf-write.ts";
import { planDrawn } from "./plan-drawn.ts";
import { bookmarkTitles } from "./set-check.ts";
import { roomOf, typicalOf } from "./set-schedules/table.ts";
import { allSheets, drawingNumber } from "./sheet.ts";
import type { Sheet } from "./sheet.ts";
import { sheetKeys } from "./sheet-keys.ts";
import { planToPaper, sheetViewports } from "./viewports.ts";
import { boxCorners, linkStyleOf, NOTE_COLORS } from "./placed-marks.ts";
import { inkPieces, lookOf, type LookedMarkup } from "./walk-mark-look.ts";
import { walkIdsOf, walkMemory, walkNotes, walkSaid, type PlanSent } from "./walk-record.ts";
import { landingsOf, type KvjobLanding } from "./kvjob-landing.ts";
import { typicalChecklist, typicalName, type TypicalChecklist } from "./typical-checklist.ts";
import { typicalCode, type Typical } from "./typicals.ts";

/**
 * The suite's job package (KAL-558 v1, KAL-617): a Plot job as a `.kvjob` zip a Survey Project opens. Each page of the
 * issued set is its own PDF; each placed Device with a Category is an item with its shared id, Tag, Category and Block
 * names and where it sits on its page (0 to 1 from the top left). Survey finds the Tag's outline on the page itself
 * (Smart Fill); the spot is where to look. A Block with no Category goes as an annotation, with no shared id.
 */

export type KvjobPage = { readonly pageId: string; readonly file: string; readonly pageIndex: number; readonly widthPt: number; readonly heightPt: number; readonly building?: string; readonly wing?: string; readonly floor?: string; readonly title: string; readonly plan?: KvjobPagePlan; readonly source: { readonly app: "plot"; readonly nativeId: string } };
/**
 * Where a plan page's drawing sits on its printed page, 0 to 1 from the top left. Plot reads it when the file is imported
 * again: it brings in the drawing without the title block printed round it (#882). `itemLayers` are the page PDF's layers
 * whose ink the package's items draw again, all of it. A mark sent as itself is not on the PDF (`withoutSentMarks`), so a
 * file has no `markLayers` any more: one from before does, and Plot still reads it. `notes` is the
 * Keynotes box: the new Page writes the usual ones itself, so the picture's go off when they say the same.
 */
export type KvjobPagePlan = { readonly box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }; 
  /** The Drawing Scale as this page prints it: inches on the page's own PDF for each real inch. None when the plan has no scale. */
  readonly inPerRealIn?: number;
  /**
   * A Sheet made from a walk's page: where that whole page sits on this one, 0 to 1 from the top left, and past them where
   * the page runs off the Sheet. Survey moves what is drawn on the walk's file by it when the Sheet takes its place (KAL-1055).
   * `turn`: how far the plan was turned here, clockwise. The box and the size are then the page's before the turn, about the same middle.
   * `rotate`: the /Rotate the page came with. Someone may have turned the page in Survey since (KAL-1055).
   * `fromSurvey`: the drawing in Survey the walk's page was made from, "<document id>:<page>" as Survey named it, so Survey knows it with nothing on it.
   */
  readonly walk?: { readonly page: string; readonly box: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }; readonly widthPt: number; readonly heightPt: number; readonly turn?: number; readonly rotate?: number; readonly fromSurvey?: string };
  /** Whether the plan shows its cameras' view cones, which start hidden and turn on with the first camera. */
  readonly viewCones?: boolean;
  /** What is drawn on the plan, in a few letters. The same as last time: only the title block changed, or nothing did (KAL-1055). */
  readonly drawn?: string;
  readonly itemLayers?: readonly string[]; readonly notes?: { readonly layer: string; readonly texts: readonly string[] } };
export type KvjobLibrary = { readonly categoryEntryId?: string; readonly typeEntryId?: string; readonly categoryName: string; readonly typeName?: string;
  /** What the walk called this Category, when Plot calls it something else: Survey matches its Template by either. */
  readonly aliases?: readonly string[] };
export type KvjobItem = FieldEvidence & {
  readonly suiteId: string;
  readonly tag: string;
  readonly library: KvjobLibrary;
  readonly pageId: string;
  readonly position: { readonly x: number; readonly y: number };
  readonly rotationDeg?: number;
  readonly building?: string;
  readonly wing?: string;
  readonly floor?: string;
  readonly location?: string;
  /** The closet, panel or switch, and port its cable ends on (kvjob-landing.ts). Plot's own: Survey shows it and never edits it. */
  readonly landing?: KvjobLanding;
  /** What Plot took from Survey for it: a word of Survey's that is still one of these gives way to Plot's newer one. */
  readonly taken?: FieldTaken;
  /** The walk's last words for it (walkSaid), so Survey knows them when that walk comes to it by itself. */
  readonly walk?: { readonly from: number; readonly location?: string; readonly note?: string; readonly media?: readonly string[] };
  /** Its Typical's code: the package's `typicals` has the rest. */
  readonly typicalCode?: string;
  readonly mediaIds: readonly string[];
  readonly source: { readonly app: "plot"; readonly nativeId: string; readonly version: 1 };
};
export type KvjobAnnotation = (Omit<KvjobMarkup, "shape"> & Pick<LookedMarkup, "shape" | "style" | "rings" | "box" | "link" | "note" | "subject" | "groupId" | "locked" | "taken"> & { readonly changedHere?: true }) | { readonly tag: string; readonly typeName: string; readonly pageId: string; readonly position: { readonly x: number; readonly y: number }; readonly source: { readonly app: "plot"; readonly nativeId: string } };
export type KvjobLibraryEntry = { readonly entryId: string; readonly kind: "category" | "categoryType"; readonly name: string; readonly parentEntryId?: string; readonly scope: "mine" };
type KvjobMedia = Omit<JobAttachment, "bytesBase64"> & { readonly suiteId: string };
export type KvjobPackage = {
  readonly format: "kalvoe.job";
  readonly version: 1;
  readonly sourceApp: "plot";
  readonly exportedAt: string;
  readonly job: { readonly suiteJobId: string; readonly name: string; readonly address?: string;
    /** The note of the walk the job came from, as Walkthru wrote it. */
    readonly note?: string;
    /** The walks the job was made from, so Survey knows a mark it drew itself before the walk. */
    readonly walkIds?: readonly string[];
    /** When each of them was sent, the last time it came here; blank when it didn't say. */
    readonly walkSentAt?: readonly string[];
    /** When the walk sent its photos, for one whose photos came by way of Survey since. */
    readonly walkMediaAt?: readonly string[]; readonly source: { readonly app: "plot"; readonly nativeId: string } };
  readonly pages: readonly KvjobPage[];
  readonly items: readonly KvjobItem[];
  /** The Typicals the items use, each with the checklist Survey gives its Category (KAL-1012). */
  readonly typicals?: readonly TypicalChecklist[];
  readonly annotations: readonly KvjobAnnotation[];
  readonly media: readonly KvjobMedia[];
  /** Media a device here has and the file doesn't. Plot lists them all, so it is empty, and one that is missing is gone. */
  readonly mediaLeftOut?: readonly string[];
};

/** How big an inch of the layout prints on a page of this size: an 11x17 set shrinks it. */
const printedPerPaper = (widthPt: number, heightPt: number): number => Math.min(widthPt / (ARCH_D_WIDTH_IN * PT_PER_IN), heightPt / (ARCH_D_HEIGHT_IN * PT_PER_IN));

/** Where a paper point on the layout (Arch D inches) lands on a page of this size, 0 to 1 from the top left. */
export function pageFraction(paper: { readonly xIn: number; readonly yIn: number }, widthPt: number, heightPt: number): { x: number; y: number } {
  const { x, y } = spotOnPage(paper, widthPt, heightPt);
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  return { x: clamp(x), y: clamp(y) };
}

/** The same, for a spot that can lie off the page: under 0 or over 1. */
function spotOnPage(paper: { readonly xIn: number; readonly yIn: number }, widthPt: number, heightPt: number): { x: number; y: number } {
  const w = ARCH_D_WIDTH_IN * PT_PER_IN;
  const h = ARCH_D_HEIGHT_IN * PT_PER_IN;
  // An 11x17 set is the Arch D layout scaled down and centered (print-paper.ts halfSizeTransform).
  const scale = Math.min(widthPt / w, heightPt / h);
  const tx = (widthPt - w * scale) / 2;
  const ty = (heightPt - h * scale) / 2;
  const round = (n: number) => (Number.isFinite(n) ? Number(n.toFixed(8)) : 0);
  return { x: round((tx + paper.xIn * PT_PER_IN * scale) / widthPt), y: round((ty + paper.yIn * PT_PER_IN * scale) / heightPt) };
}

/** pageFraction the other way: a spot on a page of this size, 0 to 1 from the top left, as a paper point on the layout. */
export function paperFromFraction(at: { readonly x: number; readonly y: number }, widthPt: number, heightPt: number): { xIn: number; yIn: number } {
  const w = ARCH_D_WIDTH_IN * PT_PER_IN;
  const h = ARCH_D_HEIGHT_IN * PT_PER_IN;
  const scale = Math.min(widthPt / w, heightPt / h);
  const tx = (widthPt - w * scale) / 2;
  const ty = (heightPt - h * scale) / 2;
  return { xIn: (at.x * widthPt - tx) / (PT_PER_IN * scale), yIn: (at.y * heightPt - ty) / (PT_PER_IN * scale) };
}

const text = (value: string | undefined): string | undefined => (value && value.trim() ? value.trim() : undefined);

/** The page each Sheet prints on in the issued set, read off its bookmarks ("B01 First Floor Plan"). */
function sheetPages(document: PlotDocument, titles: readonly string[]): Map<string, number> {
  const indexByNumber = new Map<string, number>();
  for (let i = 0; i < titles.length; i += 1) {
    const number = titles[i]!.split(" ")[0] ?? "";
    if (number && !indexByNumber.has(number)) indexByNumber.set(number, i);
  }
  const pages = new Map<string, number>();
  for (const sheet of allSheets(document)) {
    const index = indexByNumber.get(drawingNumber(sheet.id));
    if (index !== undefined) pages.set(sheet.id, index);
  }
  return pages;
}

/** The package's words for a job whose set printed these pages (sizes in points, bookmark titles). */
const isPlan = (sheet: Sheet | undefined): sheet is Sheet => Boolean(sheet && (sheet.kind === "plan" || sheet.viewport.underlay));

export function kvjobPackage(document: PlotDocument, printed: readonly { readonly title: string; readonly widthPt: number; readonly heightPt: number }[], exportedAt: string): KvjobPackage {
  const sheets = allSheets(document);
  const sheetById = new Map(sheets.map((sheet) => [sheet.id, sheet]));
  const keys = sheetKeys(sheets);
  const onPage = sheetPages(document, printed.map((page) => page.title));
  const sheetOfPage = new Map([...onPage].map(([sheetId, index]) => [index, sheetById.get(sheetId)!]));
  const pages: KvjobPage[] = printed.map((page, index) => {
    const sheet = sheetOfPage.get(index);
    const pageId = sheet ? drawingNumber(sheet.id) : `P${index + 1}`;
    const floor = isPlan(sheet) ? sharedFloor(document, sheet) : undefined;
    return {
      // One page a file: its index is in its own file (KAL-558), 0.
      pageId, file: `pages/${pageId}.pdf`, pageIndex: 0, widthPt: page.widthPt, heightPt: page.heightPt,
      ...(text(sheet?.building) ? { building: text(sheet?.building) } : {}),
      ...(text(sheet?.wing) ? { wing: text(sheet?.wing) } : {}),
      ...(floor ? { floor } : {}),
      title: page.title.trim() || pageId,
      source: { app: "plot", nativeId: (sheet && keys.get(sheet.id)) ?? `page-${index + 1}` },
    };
  });
  const aliases = categoryAliases(document);
  const landingOf = landingsOf(document);
  const typicals = new Map<string, Typical>();
  const said = walkSaid(document);
  const items: KvjobItem[] = [];
  const annotations: KvjobAnnotation[] = [];
  for (const device of document.devices) {
    const at = device.placement;
    if (at.kind !== "placed" || device.status === "remove") continue;
    const sheet = sheetById.get(at.sheetId);
    const index = onPage.get(at.sheetId);
    if (!sheet || index === undefined) continue;
    const page = pages[index]!;
    const position = pageFraction(planToPaper(sheetViewports(sheet)[0]!, { xIn: at.xIn, yIn: at.yIn }), page.widthPt, page.heightPt);
    const block = findBlock(document.stencil, device.blockId);
    const category = block?.categoryId ? findCategory(document.stencil, block.categoryId) : undefined;
    if (!category) {
      annotations.push({ tag: device.name, typeName: block?.name ?? "", pageId: page.pageId, position, source: { app: "plot", nativeId: device.id } });
      continue;
    }
    const typical = typicalOf(document as never, device);
    if (typical) typicals.set(typicalCode(typical), typical);
    const landing = landingOf(device);
    items.push({
      ...itemOf(document, device, sheet, page.pageId, position, category.name, block!.name, category.libraryEntryId, block!.libraryEntryId, aliases(device, category)),
      ...said.of(deviceSuiteId(device)),
      ...(landing ? { landing } : {}),
      ...(typical ? { typicalCode: typicalCode(typical) } : {}),
    });
  }
  const groupOf = new Map(document.groups.flatMap((group) => group.members.flatMap(({ kind, id }) => (kind === "shape" ? [[id, group.id] as const] : []))));
  for (const sheet of sheets) {
    const index = onPage.get(sheet.id);
    if (index === undefined) continue;
    const page = pages[index]!;
    const view = sheetViewports(sheet)[0]!;
    for (const shape of sheet.shapes) {
      if (isFieldPicture(sheet, shape)) {
        annotations.push(pictureOut(sheet, shape, page.pageId, (points) => points.map((point) => pageFraction(planToPaper(view, point), page.widthPt, page.heightPt)), groupOf.get(shape.id)));
        continue;
      }
      if (goesOutAsMark(sheet, shape) && shape.sticky) {
        annotations.push(noteOut(sheet, shape, page.pageId, (points) => points.map((point) => pageFraction(planToPaper(view, point), page.widthPt, page.heightPt)), groupOf.get(shape.id)));
        continue;
      }
      const geometry = goesOutAsMark(sheet, shape) ? markupGeometry(shape.geom) : undefined;
      if (!geometry) continue;
      const [from, to] = [{ xIn: 0, yIn: 0 }, { xIn: 1, yIn: 0 }].map((point) => planToPaper(view, point));
      const look = lookOf(shape, Math.hypot(to!.xIn - from!.xIn, to!.yIn - from!.yIn) * PT_PER_IN * printedPerPaper(page.widthPt, page.heightPt));
      const bend = shape.geom.kind === "line" || shape.geom.kind === "arrow" ? shape.geom.mid : null;
      const words = shape.geom.kind === "text" || shape.geom.kind === "callout" ? shape.geom : undefined;
      const onPaper = (points: readonly { readonly xIn: number; readonly yIn: number }[]) => points.map((point) => pageFraction(planToPaper(view, point), page.widthPt, page.heightPt));
      const linked = linkOut(shape, (sheetId) => {
        const at = onPage.get(sheetId);
        const target = sheetById.get(sheetId);
        if (at === undefined || !target) return undefined;
        const goes = pages[at]!;
        return { pageId: goes.pageId, spot: (point) => pageFraction(planToPaper(sheetViewports(target)[0]!, point), goes.widthPt, goes.heightPt) };
      });
      const holes = shape.geom.kind === "polyline" ? shape.geom.holes ?? [] : [];
      // A cloud goes out by its own name, with the outline it follows, as Survey and Walkthru send theirs: Walkthru draws bumps on nothing else.
      const clouded = !linked && look?.cloud !== undefined && (geometry.shape === "polygon" || geometry.shape === "rectangle") ? geometry.shape : undefined;
      const mark: KvjobAnnotation = {
        kind: "markup", id: shape.id, pageId: page.pageId, shape: linked ? "link" : clouded ? "cloud" : geometry.shape, ...(clouded ? { outline: clouded } : {}),
        points: onPaper(linked ? boxCorners(shape)! : geometry.points),
        ...(linked ? { link: linked } : {}), ...(shape.note ? { note: shape.note } : {}), ...(shape.subject ? { subject: shape.subject } : {}),
        ...(groupOf.has(shape.id) ? { groupId: groupOf.get(shape.id)! } : {}), ...(shape.locked ? { locked: true } : {}),
        // Survey keeps its own drawing of a red line until this says the designer changed it.
        ...(markChangedHere(sheet, shape) ? { changedHere: true } : {}),
        // And which look of the field's was taken here, so what the designer changed after that is the newer one there.
        ...(markTaken(sheet, shape.id) ? { taken: markTaken(sheet, shape.id) } : {}), ...factsOut(sheet, shape),
        text: geometry.text, color: words?.ink ?? shape.stroke.color, ...(look ? { style: { ...look, ...(linked ? { link: linkStyleOf(shape) } : {}), ...(bend ? { midpoint: onPaper([bend])[0]! } : {}) } } : {}),
        ...(look?.fontSize && words ? { box: onPaper([words.origin, { xIn: words.origin.xIn + words.widthIn, yIn: words.origin.yIn }, { xIn: words.origin.xIn + words.widthIn, yIn: words.origin.yIn + words.heightIn }, { xIn: words.origin.xIn, yIn: words.origin.yIn + words.heightIn }]) } : {}),
      };
      // Ink the eraser cut goes out a piece at a time, each with its holes, as Walkthru and Survey send theirs.
      const pieces = look?.ink && !linked && !clouded ? inkPieces([geometry.points, ...holes]) : [];
      if (pieces.length) for (const [index, rings] of pieces.entries()) annotations.push({ ...mark, id: index ? `${shape.id}:outline:${index}` : shape.id, points: onPaper(rings[0]!), rings: rings.map(onPaper) });
      else annotations.push(mark);
    }
  }
  const media = new Map<string, KvjobMedia>();
  const exportedDevices = new Set(items.map((item) => item.source.nativeId));
  for (const device of document.devices) {
    if (!exportedDevices.has(device.id)) continue;
    for (const { bytesBase64, file, ...entry } of device.jobAttachments ?? []) {
      media.set(entry.mediaId, {
        ...entry, suiteId: deviceSuiteId(device),
        ...(bytesBase64 !== undefined ? { file: mediaExportPath(entry.mediaId, file) } : {}),
      });
    }
  }
  const thatCame = walkMemory(document, "");
  const note = walkNotes(document);
  const address = sheets.map((sheet) => text(sheet.titleBlock.address)).find(Boolean);
  return {
    format: "kalvoe.job", version: 1, sourceApp: "plot", exportedAt,
    job: { suiteJobId: document.project.id, name: document.project.name, ...(address ? { address } : {}), ...(note ? { note } : {}), ...walkIdsOf(document), ...said.times, source: { app: "plot", nativeId: document.project.id } },
    pages: pages.map((page, index) => {
      const sheet = sheetOfPage.get(index);
      return isPlan(sheet) ? { ...page, plan: pagePlan(document, sheet, page, exportedDevices, thatCame) } : page;
    }),
    items,
    typicals: [...typicals].map(([code, typical]) => ({ code, name: typicalName(typical), ...(typical.kind === "door" ? { door: true as const } : {}), checklist: typicalChecklist(typical) })),
    annotations, media: [...media.values()], mediaLeftOut: [],
  };
}

/** The plan's frame on its printed page, and the layers whose every symbol goes out as an item. */
function pagePlan(document: PlotDocument, sheet: Sheet, page: KvjobPage, exported: ReadonlySet<string>, came: Pick<ReturnType<typeof walkMemory>, "plans" | "fromSurvey">): KvjobPagePlan {
  const { frame, paperInPerWorldIn: scale } = sheetViewports(sheet)[0]!;
  const from = pageFraction(frame, page.widthPt, page.heightPt);
  const to = pageFraction({ xIn: frame.xIn + frame.widthIn, yIn: frame.yIn + frame.heightIn }, page.widthPt, page.heightPt);
  const nameOf = (id: string) => document.layers.find((layer) => layer.id === id)?.name;
  const whole = new Map<string, boolean>();
  for (const device of document.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) continue;
    const layer = deviceInkLayer(device);
    whole.set(layer, (whole.get(layer) ?? true) && exported.has(device.id));
  }
  // A layer that also holds a drawn shape keeps its ink: no item draws that shape again.
  for (const shape of sheet.shapes) if (whole.has(shape.layerId)) whole.set(shape.layerId, false);
  const itemLayers = [...whole].filter(([, all]) => all).map(([id]) => nameOf(id)).filter((name): name is string => Boolean(name));
  const notes = sheet.notes && sheet.markers.length === 0 ? sheet.notes : null;
  const notesLayer = notes && !sheet.shapes.some((shape) => shape.layerId === notes.layerId) ? nameOf(notes.layerId) : undefined;
  const walk = walkPageOn(sheet, page, came.plans.get(sheet.suitePage ?? "")?.rotate, came.fromSurvey.get(sheet.suitePage ?? ""));
  return {
    box: { x: from.x, y: from.y, width: to.x - from.x, height: to.y - from.y },
    ...(scale ? { inPerRealIn: scale * printedPerPaper(page.widthPt, page.heightPt) } : {}),
    ...(walk ? { walk } : {}),
    viewCones: !isLayerHidden(sheet.layerStates, LAYER_VIEW_CONES),
    drawn: planDrawn(document, sheet, sheet.shapes.filter((shape) => !goesOutAsMark(sheet, shape))),
    ...(itemLayers.length ? { itemLayers } : {}),
    ...(notes && notesLayer ? { notes: { layer: notesLayer, texts: notes.notes.map((note) => note.text) } } : {}),
  };
}

/** Where the walk's page this Sheet was made from sits on the printed page. None for another Sheet. */
function walkPageOn(sheet: Sheet, page: KvjobPage, rotate?: number, fromSurvey?: string): KvjobPagePlan["walk"] {
  const view = sheetViewports(sheet)[0]!;
  const underlay = sheet.viewport.underlay;
  if (!sheet.suitePage || !underlay || underlay.source.unit !== "pdfUser") return undefined;
  const { xIn, yIn, widthIn, heightIn } = underlay.placement;
  const came = pageAsItCame(underlay.source);
  const turn = (((came.deg + view.rotationDeg) % 360) + 360) % 360;
  const middle = planToPaper(view, { xIn: xIn + widthIn * came.u, yIn: yIn + heightIn * came.v });
  const half = ((widthIn / underlay.source.width) * view.k) / 2;
  const [halfW, halfH] = [came.width * half, came.height * half];
  const [from, to] = [-1, 1].map((side) => spotOnPage({ xIn: middle.xIn + side * halfW, yIn: middle.yIn + side * halfH }, page.widthPt, page.heightPt)) as [{ x: number; y: number }, { x: number; y: number }];
  return {
    page: sheet.suitePage,
    box: { x: from.x, y: from.y, width: to.x - from.x, height: to.y - from.y },
    widthPt: came.width,
    heightPt: came.height,
    ...(turn ? { turn } : {}),
    ...(rotate === undefined ? {} : { rotate }),
    ...(fromSurvey ? { fromSurvey } : {}),
  };
}

function mediaExportPath(id: string, file: string | undefined): string {
  const encoded = Array.from(strToU8(id), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const ext = isJobMediaPath(file) ? file.match(/\.[a-z0-9]+$/i)?.[0] ?? "" : "";
  return `media/item-${encoded}${ext}`;
}

/** Where a Hyperlink off a walk goes, in the file's own words: a page by its `pageId`. Undefined when it goes nowhere the file has. */
function linkOut(shape: Shape, pageOf: (sheetId: string) => { readonly pageId: string; readonly spot: (point: { readonly xIn: number; readonly yIn: number }) => { x: number; y: number } } | undefined): LookedMarkup["link"] {
  const { link } = shape;
  if (!link || !boxCorners(shape)) return undefined;
  if (link.kind === "url") return link;
  const page = pageOf(link.sheetId);
  if (!page) return undefined;
  if (link.kind === "page") return { kind: "page", pageId: page.pageId };
  const { xIn, yIn, widthIn, heightIn } = link.rect;
  const [from, to] = [page.spot({ xIn, yIn }), page.spot({ xIn: xIn + widthIn, yIn: yIn + heightIn })];
  return { kind: "area", pageId: page.pageId, rect: { x: from.x, y: from.y, width: to.x - from.x, height: to.y - from.y } };
}

/** The Note and Subject taken here from the field, so Survey knows that what the designer wrote after is newer. */
function factsOut(sheet: Sheet, shape: Shape): { readonly factsTaken?: FieldFacts } {
  const facts = factsTaken(sheet, shape.id);
  // A mark with no words, then and now, has nothing to tell.
  return facts?.at && (facts.note || facts.subject || shape.note || shape.subject) ? { factsTaken: facts } : {};
}

/** A sticky note the field placed, as Survey sends its own: words in a box, with the paper's color (KAL-1055). */
function noteOut(sheet: Sheet, shape: Shape, pageId: string, onPaper: (points: readonly Point[]) => { x: number; y: number }[], groupId: string | undefined): KvjobAnnotation {
  const taken = markTaken(sheet, shape.id);
  const box = onPaper(boxCorners(shape)!);
  return {
    kind: "markup", id: shape.id, pageId, shape: "text", points: [box[0]!], box, text: shape.note ?? "", color: "#000000",
    ...(shape.subject ? { subject: shape.subject } : {}), ...(groupId ? { groupId } : {}), ...(shape.locked ? { locked: true } : {}),
    ...(markChangedHere(sheet, shape) ? { changedHere: true } : {}), ...(taken ? { taken } : {}), ...factsOut(sheet, shape),
    style: { fontSize: 12, opacity: 1, sticky: shape.fill?.kind === "solid" ? shape.fill.color : NOTE_COLORS[0]!.hex },
  } as LookedMarkup as KvjobMarkup;
}

/** A picture the field placed, as it came: its four corners from the top left round, and its bytes (KAL-1055). */
function pictureOut(sheet: Sheet, shape: Shape & { readonly geom: Extract<Shape["geom"], { kind: "image" }> }, pageId: string, onPaper: (points: readonly Point[]) => { x: number; y: number }[], groupId: string | undefined): KvjobMarkup {
  const { mimeType, bytesBase64, widthPx, heightPx } = shape.geom;
  const taken = markTaken(sheet, shape.id);
  return {
    kind: "markup", id: shape.id, pageId, shape: "image", points: onPaper(boxTurnCorners(shape)),
    image: { src: `data:${mimeType};base64,${bytesBase64}`, width: widthPx, height: heightPx },
    ...(shape.note ? { note: shape.note } : {}), ...(shape.subject ? { subject: shape.subject } : {}), ...(groupId ? { groupId } : {}), ...(shape.locked ? { locked: true } : {}),
    ...(markChangedHere(sheet, shape) ? { changedHere: true } : {}), ...(taken ? { taken } : {}), ...factsOut(sheet, shape), style: { opacity: shape.stroke.opacity ?? 1 },
  } as LookedMarkup as KvjobMarkup;
}

/**
 * Whether a Field mark goes out as a mark of its own. A Dimension's number and words turned in Plot are drawn whole
 * only by Plot, so they stay on the page's picture.
 */
function goesOutAsMark(sheet: Sheet, shape: Shape): boolean {
  if (isFieldPicture(sheet, shape)) return true;
  if (shape.layerId !== LAYER_FIELD_MARKS || shape.geom.kind === "dimension") return false;
  if (shape.sticky) return boxCorners(shape) !== null;
  return markupGeometry(shape.geom) !== undefined && !(isWords(shape) && shapeTurnDeg(shape) !== 0);
}

/** The job to print a job file's pages from: Survey draws the marks the file sends, so on the page too each showed twice (#1048). */
export function withoutSentMarks(document: PlotDocument): PlotDocument {
  const strip = (one: PlotDocument): PlotDocument => withSheets(one, (sheet) => {
    const shapes = sheet.shapes.filter((shape) => !goesOutAsMark(sheet, shape));
    return shapes.length === sheet.shapes.length ? sheet : { ...sheet, shapes };
  });
  return withLockedCopies(strip(document), strip);
}

export function markupGeometry(geom: Shape["geom"]): { shape: KvjobMarkup["shape"]; points: readonly { xIn: number; yIn: number }[]; text?: string } | undefined {
  switch (geom.kind) {
    case "line":
    case "arrow":
    case "rectangle":
    case "cloud":
      return { shape: geom.kind, points: [geom.a, geom.b] };
    case "dimension":
      return geom.measure ? undefined : { shape: "line", points: [geom.a, geom.b], ...(geom.words ? { text: geom.words } : {}) };
    case "polyline":
      return { shape: geom.closed ? "polygon" : "polyline", points: geom.points };
    case "pen":
      return { shape: "pen", points: geom.points };
    case "callout":
      return { shape: "callout", points: [geom.tip, ...(geom.knee ? [geom.knee] : []), geom.origin], text: geom.text };
    case "text":
      return { shape: "text", points: [geom.origin], text: geom.text };
  }
}

function evidenceChecklist(evidence: FieldEvidence): string | undefined {
  const checklistObj = typeof evidence.checklist === "string" ? undefined : evidence.checklist;
  return text(evidence.checklistSummary) ?? text(typeof evidence.checklist === "string" ? evidence.checklist : typeof checklistObj?.summary === "string" ? checklistObj.summary : undefined);
}

/** The Description Plot shows for a Device that came with field evidence: the evidence's own description, notes and checklist, one paragraph each. */
function evidenceDescription(evidence: FieldEvidence): string {
  const checklist = evidenceChecklist(evidence);
  let out = text(evidence.description) ?? "";
  for (const entry of [text(evidence.notes), checklist ? `Checklist: ${checklist}` : undefined]) {
    if (entry && !`\n\n${out}\n\n`.includes(`\n\n${entry}\n\n`)) out = [out, entry].filter(Boolean).join("\n\n");
  }
  return out;
}

/**
 * What an item says about itself. Survey shows an item's `notes` on its
 * marker and never shows `description`, so a Description written or edited in
 * Plot goes out as the item's notes (tester reports Plot #956, Dec 14 and 17).
 * A Description still as the walk brought it goes out as it came. The
 * checklist travels in its own fields, so its line is left out of the notes.
 */
export function itemText(device: Pick<Device, "description" | "fieldEvidence">): Partial<FieldEvidence> {
  const evidence = device.fieldEvidence;
  const description = text(device.description);
  if (!evidence) return description ? { notes: description } : {};
  if ((description ?? "") === evidenceDescription(evidence)) return evidence;
  const { description: _description, notes: _notes, ...rest } = evidence;
  const checklist = evidenceChecklist(evidence);
  const notes = text((description ?? "").split(/\n{2,}/).filter((part) => !checklist || part.trim() !== `Checklist: ${checklist}`).join("\n\n"));
  return { ...rest, ...(notes ? { notes } : {}) };
}

/**
 * The walk's own name for a Device's Category, when it isn't Plot's: "Network drop" for a Data outlet the walk brought.
 * A Device added in Plot takes the name its Category's walk Devices share. One moved to another Category loses it.
 */
function categoryAliases(document: PlotDocument): (device: Device, category: { readonly id: string; readonly name: string }) => string | undefined {
  const own = (device: Device, categoryId: string): string | undefined => (device.walkCategory?.categoryId === categoryId ? device.walkCategory.name : undefined);
  const shared = new Map<string, Set<string>>();
  for (const category of document.stencil.categories) shared.set(category.id, new Set());
  for (const device of document.devices) {
    const categoryId = findBlock(document.stencil, device.blockId)?.categoryId;
    const name = categoryId ? own(device, categoryId) : undefined;
    if (name && name !== document.stencil.categories.find((one) => one.id === categoryId)?.name) shared.get(categoryId!)?.add(name);
  }
  return (device, category) => {
    const names = shared.get(category.id);
    const name = own(device, category.id) ?? (names?.size === 1 ? [...names][0] : undefined);
    return name && name !== category.name ? name : undefined;
  };
}

function itemOf(document: PlotDocument, device: Device, sheet: Sheet, pageId: string, position: { x: number; y: number }, categoryName: string, typeName: string, categoryEntryId?: string, typeEntryId?: string, alias?: string): KvjobItem {
  const at = device.placement.kind === "placed" ? device.placement : null;
  const area = at ? floorAreaAt(sheet, at) : undefined;
  const building = text(area?.building) ?? text(sheet.building);
  const wing = text(device.wing ?? sheet.wing);
  const floor = area ? floorLabel(area.buildingFloor) : sharedFloor(document, sheet);
  const location = text(roomOf(device, document as never));
  return {
    suiteId: deviceSuiteId(device),
    tag: device.name,
    library: { ...(categoryEntryId ? { categoryEntryId } : {}), ...(typeEntryId ? { typeEntryId } : {}), categoryName, typeName, ...(alias ? { aliases: [alias] } : {}) },
    pageId,
    position,
    ...(device.rotationDeg ? { rotationDeg: device.rotationDeg } : {}),
    ...(building ? { building } : {}),
    ...(wing ? { wing } : {}),
    ...(floor ? { floor } : {}),
    ...(location ? { location } : {}),
    ...itemText(device),
    ...(device.fieldTaken ? { taken: device.fieldTaken } : {}),
    mediaIds: device.jobAttachments?.map((entry) => entry.mediaId) ?? [],
    source: { app: "plot", nativeId: device.id, version: 1 },
  };
}

/** The Categories and Blocks the items name, for Survey's side-by-side Category screen. Ids only where Plot has them. */
export function kvjobLibrary(items: readonly KvjobItem[]): KvjobLibraryEntry[] {
  const out = new Map<string, KvjobLibraryEntry>();
  for (const item of items) {
    const category = item.library.categoryEntryId ?? `plot-category:${item.library.categoryName}`;
    if (!out.has(category)) out.set(category, { entryId: category, kind: "category", name: item.library.categoryName, scope: "mine" });
    if (!item.library.typeName) continue;
    const type = item.library.typeEntryId ?? `plot-block:${item.library.categoryName}/${item.library.typeName}`;
    if (!out.has(type)) out.set(type, { entryId: type, kind: "categoryType", name: item.library.typeName, parentEntryId: category, scope: "mine" });
  }
  return [...out.values()];
}

/** The `.kvjob` file: the package, the library and each page of the issued set as its own PDF. */
export async function kvjobZip(document: PlotDocument, setPdf: Uint8Array, exportedAt = new Date().toISOString()): Promise<{ bytes: Uint8Array; package: KvjobPackage }> {
  const set = await PDFDocument.load(setPdf, { updateMetadata: false });
  const titles = bookmarkTitles(set);
  const printed = set.getPages().map((page, index) => ({ title: titles[index] ?? "", widthPt: page.getWidth(), heightPt: page.getHeight() }));
  const pkg = kvjobPackage(document, printed, exportedAt);
  // PDF pages are already Flate-compressed by pdf-lib; level 1 avoids wasting CPU on re-deflating embedded streams while keeping JSON compact at level 6.
  const files: Record<string, [Uint8Array, { level: 1 | 6 }]> = {};
  for (const [index, page] of pkg.pages.entries()) {
    const one = await PDFDocument.create();
    one.addPage(copyPageKeepingLayers(set, one, index));
    files[page.file] = [await one.save(), { level: 1 }];
  }
  const media = new Map(pkg.media.map((entry) => [entry.mediaId, entry]));
  const exportedDevices = new Set(pkg.items.map((item) => item.source.nativeId));
  for (const device of document.devices) {
    if (!exportedDevices.has(device.id)) continue;
    for (const entry of device.jobAttachments ?? []) {
      const record = media.get(entry.mediaId);
      if (record?.file && record.suiteId === deviceSuiteId(device) && entry.bytesBase64 !== undefined) {
        files[record.file] = [decodeUnderlayBytes(entry.bytesBase64), { level: 1 }];
      }
    }
  }
  const customBlocks = document.stencil.blocks.flatMap((block) => block.customArt ? [{
    name: block.name,
    category: findCategory(document.stencil, block.categoryId ?? "")?.name ?? "Custom",
    customArt: block.customArt,
  }] : []);
  if (customBlocks.length) files["plot/custom-blocks.json"] = [strToU8(JSON.stringify(customBlocks)), { level: 6 }];
  files["package.json"] = [strToU8(JSON.stringify(pkg, null, 1)), { level: 6 }];
  files["library.json"] = [strToU8(JSON.stringify(kvjobLibrary(pkg.items), null, 1)), { level: 6 }];
  return { bytes: zipSync(files), package: pkg };
}
