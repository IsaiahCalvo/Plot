import { shownPageBox } from "./pdf-page-box.ts";
import { openBroughtPdf } from "./pdf-unlock.ts";
import { strFromU8 } from "fflate";
import { ArchiveLimitError, unzipJobFile } from "./safe-unzip.ts";
import { PDFDocument, type PDFPage } from "pdf-lib";
import { deviceSuiteId, type Block, type Category, type Device, type FieldEvidence, type JobAttachment } from "./device.ts";
import { planAt, blockForItem, categoryMatch, fieldMarkId, plainBlockOf, markupShape, surveyEvidence, type IncomingFieldEvidence, type KvjobMarkup } from "./field-changes.ts";
import { distinctWalkSuiteId, pageTurn, placedTurn, quarterTurn, shownSpot, walkPageKey } from "./walk-page.ts";
import { visitsAsOne } from "./walk-family.ts";
import { inkInOnePiece, isKnownLeftOut, markKind, marksLeftOutWords, markLook, measureShapes, wordMarkShapes, type LookedMarkup } from "./walk-mark-look.ts";
import { linksNowhereWords, type PageLanding, placedShape, recordingWords, stickyShape, withWalkFacts } from "./walk-placed-marks.ts";
import { floorLabel, floorPlanTitle, isPlainFloor, LOWEST_FLOOR, parseFloor } from "./floor-label.ts";
import { blockWord } from "./block-words.ts";
import { applyActionsInOneSync, previewAction, type PlotAction, type PlotDocument } from "./model.ts";
import { scaleLabelOnPaper, underlayToViewport } from "./scale.ts";
import { LAYER_FIELD_MARKS, LAYER_VIEW_CONES } from "./layers.ts";
import { largestFittingScale, printedScaleLabel } from "./printed-scale.ts";
import { pageFraction } from "./kvjob.ts";
import { ARCH_D_HEIGHT_IN, ARCH_D_WIDTH_IN } from "./pdf-write.ts";
import { allSheets, drawingNumber, offCanvas, TITLE_STRIP_DEPTH_IN, VIEWPORT_LEFT_IN, VIEWPORT_MARGIN_IN, viewportBoxInches, type Sheet } from "./sheet.ts";
import { encodeUnderlayBytes, type PlaceUnderlayInput, type Underlay } from "./underlay.ts";
import { walkMemory, type PagePlace, type WalkRecord } from "./walk-record.ts";
import { collectMedia, mediaSaid, mediaTakenOff, mediaWords, newMedia, walkPhoto, type WalkMedia } from "./walk-media.ts";
import { markDeletedHere } from "./field-mark-memory.ts";
import { withOwnPages } from "./walk-own-pages.ts";
import { pageSheetName, placeChanges, placeOf } from "./walk-places.ts";
import { resentChanges, sentOf, type ResentItem, type WalkChange } from "./walk-resend.ts";
import { unmeasuredPlanSteps } from "./underlay-settle.ts";
import type { PlanMeasure } from "./underlay-display.ts";
import { copyPageKeepingLayers } from "./pdf-plan-layers.ts";
import { closetNamesClear, closetsWords, isClosetItem, placeWalkClosets, type WalkClosetIn, type WalkClosetNode } from "./walk-closets.ts";
import { WalkMarks } from "./walk-marks.ts";
import { WalkPlans } from "./walk-plans.ts";
import { walkTypicals, type WalkTypicalRow, type WalkTypicals } from "./walk-typicals.ts";
import type { TypicalsLibrary } from "./typicals-library.ts";

/**
 * A walk from Walkthru brought into a Plot job (KAL-616). Walkthru writes the suite's `.kvjob` (docs/spec/kvjob-walk.md)
 * with `sourceApp: "walkthru"`: one PDF a walk page, and one item for each Node with a Category. Each page becomes a
 * plan Sheet with that PDF under it; each item becomes a Device at its spot, keeping its shared id, Tag, Wing and
 * Location.
 *
 * Plot looks up the Category by library id, by name, then by an everyday word for it ("Network drop" is Data
 * outlets), and the Block by Type (`blockForItem`). When neither names one Block, the Category starts on the Block
 * picked for it last time, else on its plain one (`plainBlocks`), and the review shows that pick to change. What is
 * left has no Block and is left out. Plot uses the shared id to skip Devices it already has, and `Sheet.suitePage`
 * to reuse Sheets from an earlier import.
 */

type Fraction = { readonly x: number; readonly y: number };
type Source = { readonly app?: string; readonly nativeId?: string; readonly version?: number };
export type WalkPage = {
  /** The page of this job it is, in a walk made from this job, and whether that Sheet was deleted here (walk-own-pages.ts). */
  readonly ownSheet?: string; readonly ownSheetGone?: true;
  /** The page of another app's job a plan in Walkthru was made from. */
  readonly cameFrom?: { readonly app?: string; readonly jobId?: string; readonly nativeId?: string; readonly part?: string };
  readonly pageId?: string; readonly file?: string; readonly pageIndex?: number; readonly widthPt?: number; readonly heightPt?: number; readonly title?: string; readonly name?: string; readonly building?: string; readonly wing?: string; readonly floor?: string | number; readonly source?: Source;
  /** A Walkthru page's scale, when it has one: inches on the page's PDF for each real inch, as `plan.inPerRealIn` (KAL-1016). */
  readonly inPerRealIn?: unknown;
  /** The document this page came from, when a whole Project was sent as one file (KAL-1001). */
  readonly job?: { readonly suiteJobId?: string; readonly name?: string; readonly copiedFrom?: string; readonly gone?: readonly string[] };
  /** A Plot page's drawing on its printed page (kvjob.ts `KvjobPagePlan`): brought in without the title block round it. */
  readonly plan?: { readonly box?: { readonly x?: number; readonly y?: number; readonly width?: number; readonly height?: number }; readonly inPerRealIn?: unknown; readonly viewCones?: unknown; readonly itemLayers?: readonly unknown[]; readonly markLayers?: readonly unknown[]; readonly notes?: { readonly layer?: unknown; readonly texts?: readonly unknown[] } } };
export type WalkItem = IncomingFieldEvidence & { readonly suiteId?: string; readonly tag?: string; readonly library?: { readonly categoryEntryId?: string; readonly typeEntryId?: string; readonly categoryName?: string; readonly typeName?: string; readonly aliases?: readonly unknown[] }; readonly pageId?: string; readonly position?: Fraction; readonly building?: string; readonly wing?: string; readonly floor?: string | number; readonly location?: string; readonly mediaIds?: readonly string[]; readonly source?: Source };
export type WalkPackage = { readonly format?: string; readonly version?: number; readonly sourceApp?: string; readonly exportedAt?: string; readonly job?: { readonly name?: string; readonly suiteJobId?: string; readonly note?: string; readonly gone?: readonly string[] }; readonly pages?: readonly WalkPage[]; readonly items?: readonly WalkItem[]; readonly closets?: readonly WalkClosetNode[]; readonly annotations?: readonly unknown[]; readonly media?: readonly WalkMedia[]; readonly mediaLeftOut?: readonly unknown[]; readonly notes?: readonly unknown[] };
export type WalkFile = { readonly pkg: WalkPackage; readonly files: Readonly<Record<string, Uint8Array>> };

export type WalkPlan = {
  /** Each walk page and the Sheet it lands on; `isNew` false is a Sheet an earlier import made. */
  readonly pages: readonly { readonly page: string; readonly sheet: string; readonly title: string; readonly isNew: boolean }[];
  /** Discipline, detail, or diagram Sheets Plot adds automatically for the imported devices (e.g. G01, O01, C01, L01, D01). */
  readonly addedSheets?: readonly { readonly sheet: string; readonly title: string }[];
  readonly devices: readonly { readonly tag: string; readonly block: string; readonly sheet: string; readonly suiteId: string }[];
  readonly byBlock: readonly { readonly block: string; readonly count: number }[];
  /** The walk's IT closets that come in (KAL-1010); `had` is one the job has already and only gets its tag on the plan. */
  readonly closets?: readonly { readonly name: string; readonly sheet: string; readonly had?: true }[];
  /** Each of those Blocks as the Blocks panel names it. */
  readonly labels?: Readonly<Record<string, string>>;
  /**
   * Each Category with a Block to pick (Walkthru has no Category Types, so a Category may have several Blocks), with
   * the Blocks the user may pick for it. `blockId` is the one it comes in as; a Category without it is left out.
   */
  readonly notInJob: readonly WalkUnmatched[];
  /** Each of the walk's Categories that comes in, once, with the Typicals the designer may give all its devices (KAL-1011). */
  readonly typicals?: readonly WalkTypicalRow[];
  /** Items whose shared id a Device in the job already has: skipped. */
  readonly alreadyHere: { readonly count: number; readonly tags: readonly string[] };
  /** What a walk sent again changed on devices it brought before, each with a tick. The ticked ones are in `actions`. */
  readonly changes?: readonly WalkChange[];
  /** What the designer deleted here and the walk still has. Ticked, it comes back. */
  readonly deletedHere?: readonly { readonly id: string; readonly words: string; readonly ticked: boolean }[];
  /** What the walk no longer has and this job does, in words. It stays. */
  readonly gone?: readonly string[];
  /** A drawing Survey made first, so the words name Survey, not a walk. */
  readonly survey?: true;
  /** The person's own note on the whole walk, when this job does not have it yet. */
  readonly walkNote?: string;
  /** The photos, videos and voice notes the walk now has for devices this job had already. */
  readonly newMedia?: readonly NewMedia[];
  readonly notes: readonly string[];
  /** The steps, as one undo step. */
  readonly actions: readonly PlotAction[];
  /** The settled preview document after `actions`, so callers don't replay `actions` just to inspect unmeasured underlays. */
  readonly after?: PlotDocument;
};

export type NewMedia = { readonly tag: string; readonly media: readonly Pick<JobAttachment, "kind" | "file">[] };

export type WalkChoice = { readonly blockId: string; readonly name: string;
  /** Its name as the Blocks panel says it, "Card reader (CR)". */
  readonly label?: string;
  /** Its Category's name, when the choices span more than one. */
  readonly group?: string };
export type WalkUnmatched = { readonly category: string;
  /** How many are left out, and their Tags. */
  readonly count: number; readonly tags: readonly string[]; readonly choices: readonly WalkChoice[]; readonly blockId?: string; readonly block?: string;
  /** How many of the walk's new items are in this Category. */
  readonly total?: number;
  /** Plot filled the Block in: the user has not picked it in this review. */
  readonly auto?: boolean };
/** The Block the user picked for each Category, by its `category` words. An empty one leaves the Category out. */
export type WalkPicks = Readonly<Record<string, string>>;
export type WalkOptions = {
  /** The Blocks picked in earlier imports, where this review has no pick. */
  readonly remembered?: WalkPicks;
  /** The Typical picked for each Category in this review, by its library id. An empty one follows the Block. */
  readonly typicals?: WalkPicks;
  /** The Typicals picked in earlier imports, where this review has no pick. */
  readonly rememberedTypicals?: WalkPicks;
  /** The Typicals on offer besides the job's own: Plot's when not given. */
  readonly library?: TypicalsLibrary;
  /** The scale notes printed on a page's PDF, most common first (pdf.js reads them, so the caller brings it). */
  readonly scaleNotes?: (pdf: Uint8Array, pageId: string) => Promise<readonly number[]>;
  /** The rows ticked or unticked in this review, by the id of a `changes` or `deletedHere` row. */
  readonly ticks?: Readonly<Record<string, boolean>>;
};

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : typeof value === "number" && Number.isFinite(value) ? String(value) : "");
const isFraction = (p: unknown): p is Fraction => !!p && Number.isFinite((p as Fraction).x) && Number.isFinite((p as Fraction).y);

/** Read a Plot or Walkthru job file. A suite transfer can require a specific source. */
export function readWalkFile(bytes: Uint8Array, sourceApp?: "walkthru" | "survey" | "plot" | "any"): WalkFile {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipJobFile(bytes);
  } catch (error) {
    if (error instanceof ArchiveLimitError) throw error;
    throw new Error("This is not a job file. Pick a .kvjob file made by Plot or Walkthru.");
  }
  const raw = files["package.json"];
  if (!raw) throw new Error("This is not a job file: it has no package.json.");
  let pkg: WalkPackage;
  try {
    pkg = JSON.parse(strFromU8(raw)) as WalkPackage;
  } catch {
    throw new Error("This job file is damaged: Plot can't read its package.json.");
  }
  if (pkg?.format !== "kalvoe.job") throw new Error("This is not a Kal Voe job file.");
  const expected = sourceApp === "any"
    ? pkg.sourceApp === "walkthru" || pkg.sourceApp === "plot" || pkg.sourceApp === "survey"
    // A job that began in Survey comes in like a walk. One that began in Plot brings field changes, with an import of its own.
    : sourceApp ? pkg.sourceApp === sourceApp : pkg.sourceApp === "walkthru" || pkg.sourceApp === "plot"
      || (pkg.sourceApp === "survey" && (pkg.job as { source?: { app?: string } } | undefined)?.source?.app === "survey");
  if (!expected) {
    const from = pkg.sourceApp === "survey" ? "Survey" : pkg.sourceApp === "plot" ? "Plot" : "another app";
    const detail = sourceApp
      ? "Its source app does not match the selected import."
      : "Import job file supports Plot and Walkthru files.";
    throw new Error(`This job file comes from ${from}. ${detail}${pkg.sourceApp === "survey" ? " Use Import field changes for it." : ""}`);
  }
  // An empty entry in a damaged list says nothing: skip it, rather than stop the whole import on it.
  const real = <T>(list: readonly T[] | undefined): readonly T[] => (Array.isArray(list) ? list.filter((one) => one !== null && typeof one === "object") : []);
  return { pkg: visitsAsOne({ ...pkg, pages: real(pkg.pages), items: real(pkg.items), ...(pkg.closets ? { closets: real(pkg.closets) } : {}) }), files };
}

/** The longest building name a Page keeps; Walkthru takes up to 120 letters. */
const BUILDING_MAX = 40;

/**
 * A walk's building name cut to what a Page keeps, at a word where one ends near the cut. Two long names that start
 * alike stay two buildings: the second ends in " 2". One long name used to stop the whole import (#955).
 */
function shortBuilding(name: string, given: Map<string, string>): string {
  const had = given.get(name);
  if (had) return had;
  const cut = (max: number) => {
    const head = name.slice(0, max + 1);
    const space = head.lastIndexOf(" ");
    return (space >= max - 12 ? head.slice(0, space) : head.slice(0, max)).trim();
  };
  const used = new Set([...given.values()].map((one) => one.toLowerCase()));
  let short = name.length > BUILDING_MAX ? cut(BUILDING_MAX) : name;
  for (let n = 2; used.has(short.toLowerCase()); n += 1) short = `${cut(BUILDING_MAX - String(n).length - 1)} ${n}`;
  given.set(name, short);
  return short;
}

export { distinctWalkSuiteId, shownSpot, walkPageKey } from "./walk-page.ts";

type Box = { readonly x: number; readonly y: number; readonly width: number; readonly height: number };

/** A plan from a Plot that did not yet say where its drawing sits: every plan it printed had the frame a new Page has. */
const oldPlotPlan = (page: WalkPage, app: string | undefined): boolean => app === "plot" && !page.plan && !!clean(page.floor) && (page.widthPt ?? 0) > 0 && (page.heightPt ?? 0) > 0;

function usualBox(page: WalkPage): Box {
  const from = pageFraction({ xIn: VIEWPORT_LEFT_IN, yIn: VIEWPORT_MARGIN_IN }, page.widthPt!, page.heightPt!);
  const to = pageFraction({ xIn: ARCH_D_WIDTH_IN - TITLE_STRIP_DEPTH_IN, yIn: ARCH_D_HEIGHT_IN - VIEWPORT_MARGIN_IN }, page.widthPt!, page.heightPt!);
  return { x: from.x, y: from.y, width: to.x - from.x, height: to.y - from.y };
}

/** The part of a Plot page that is the drawing, or nothing for a page that says none or says it wrong. */
function planBox(page: WalkPage, app: string | undefined): Box | undefined {
  if (oldPlotPlan(page, app)) return usualBox(page);
  const box = page.plan?.box;
  if (!box || ![box.x, box.y, box.width, box.height].every(Number.isFinite)) return undefined;
  const { x, y, width, height } = box as Box;
  return x >= 0 && y >= 0 && width > 0.01 && height > 0.01 && x + width <= 1.0001 && y + height <= 1.0001 ? { x, y, width, height } : undefined;
}

type SpotOn = (pageId: string, sheet: Sheet, point: Fraction) => { readonly xIn: number; readonly yIn: number } | undefined;

/** A spot on the whole printed page, as a spot on the drawing cut out of it. */
const spotInBox = (p: Fraction, box: Box | undefined): Fraction => (box ? { x: (p.x - box.x) / box.width, y: (p.y - box.y) / box.height } : p);

/** The page's PDF as one page of its own, with its size as it shows (after /Rotate, as pdf.js reads it). With `cut`, only that part of the page shows. */
async function onePagePdf(bytes: Uint8Array, index: number, cut?: Box): Promise<{ bytes: Uint8Array; width: number; height: number; turn: number } | string> {
  let pdf: PDFDocument;
  try {
    ({ doc: pdf, bytes } = await openBroughtPdf(bytes));
  } catch {
    return "Plot can't read it as a PDF";
  }
  const count = pdf.getPageCount();
  if (index < 0 || index >= count) return `its PDF has ${count} page${count === 1 ? "" : "s"}, not page ${index + 1}`;
  let page = pdf.getPage(index);
  let out = bytes;
  // A turned page is not one Plot wrote: it comes in whole.
  const cutting = cut && quarterTurn(page.getRotation().angle) === 0 ? cut : undefined;
  if (count > 1) {
    const alone = await PDFDocument.create();
    page = alone.addPage(copyPageKeepingLayers(pdf, alone, index));
    if (cutting) cutPage(page, cutting);
    out = await alone.save();
  } else if (cutting) {
    cutPage(page, cutting);
    out = await pdf.save();
  }
  const box = shownPageBox(page);
  const turn = quarterTurn(page.getRotation().angle);
  const turned = turn % 180 === 90;
  return { bytes: out, width: turned ? box.height : box.width, height: turned ? box.width : box.height, turn };
}

/** Show only this part of the page: a reader, the desk and the issued set all keep to a page's crop box. */
function cutPage(page: PDFPage, cut: Box): void {
  const whole = shownPageBox(page);
  page.setCropBox(whole.left + cut.x * whole.width, whole.bottom + (1 - cut.y - cut.height) * whole.height, cut.width * whole.width, cut.height * whole.height);
}

/**
 * The pages to bring in. A Plot file holds its whole printed set: the cover, schedules and details are drawings Plot
 * makes itself, and as plans they put a title block inside a title block (#882). Only its plans come in.
 */
function pagesToBring(walk: WalkFile, notes: string[]): readonly WalkPage[] {
  const all = walk.pkg.pages ?? [];
  if (walk.pkg.sourceApp !== "plot") return all;
  const holds = new Set((walk.pkg.items ?? []).map((item) => clean(item.pageId)));
  const plans = all.filter((page) => clean(page.floor) || page.plan || holds.has(clean(page.pageId)));
  if (plans.length === 0 || plans.length === all.length) return all;
  const left = all.filter((page) => !plans.includes(page)).map((page) => clean(page.pageId)).filter(Boolean);
  notes.push(`Plot brings in the plan pages only. It makes the cover, schedule and detail pages itself, so it left out ${left.join(", ")}.`);
  return plans;
}

/** True when the new Page writes the very Keynotes the Plot page's picture shows. */
function sameNotes(sheet: Sheet | undefined, page: WalkPage): boolean {
  const said = page.plan?.notes?.texts;
  const own = sheet?.notes?.notes;
  return Array.isArray(said) && !!own && own.length === said.length && own.every((note, index) => note.text === said[index]);
}

/**
 * A Plot page's title without its old drawing number: "B01 First Floor Plan" is "First Floor Plan" on its new Page.
 * Survey names a page by its file: "Depot.pdf" is "Depot", and a page of a longer file says which one, "Depot, page 2",
 * the words Walkthru sends (KAL-1055).
 */
function pageTitle(page: WalkPage, app: string | undefined, pages: readonly WalkPage[]): string {
  const title = clean(page.title) || clean(page.name);
  const number = clean(page.pageId);
  if (app === "survey") {
    const [, file, at] = /^(\S+):(\d+)$/.exec(number) ?? [];
    const plain = title.replace(/\.pdf$/i, "").trim();
    const longer = !!file && pages.some((other) => other !== page && clean(other.pageId).startsWith(`${file}:`));
    return plain && longer ? `${plain}, page ${at}` : plain;
  }
  return app === "plot" && number && title.startsWith(`${number} `) ? title.slice(number.length + 1).trim() : title;
}

/** With a whole Project in one file, a page also says which document it came from: "East wing, Floor 1". */
function withDocumentName(title: string, page: WalkPage, pages: readonly WalkPage[]): string {
  const name = clean(page.job?.name);
  if (!name || name === title || new Set(pages.map((each) => clean(each.job?.suiteJobId))).size < 2) return title;
  return title ? `${name}, ${title}` : name;
}

/**
 * How the review names a walk page (#885). Walkthru's ids ("P1") read fine. Survey names a page by its document's
 * internal id and page number ("2f326c5c-…:1"), which means nothing to a person, so that page reads as its document's
 * name and page number ("Depot.pdf, page 1"), or "Page 1" when the package gives no name.
 */
export function shownPageLabel(page: WalkPage, index: number): string {
  const id = clean(page.pageId);
  const internal = /^\S+:(\d+)$/.exec(id) ?? (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(id) ? [id] : null);
  if (id && !internal) return id;
  const number = internal?.[1] ? Number(internal[1]) : Number.isInteger(page.pageIndex) ? page.pageIndex! + 1 : index + 1;
  const name = clean(page.title) || clean(page.name);
  return name ? `${name}, page ${number}` : `Page ${number}`;
}

const fileName = (page: WalkPage, label: string): string => {
  const base = clean(page.file).split("/").pop() ?? "";
  return /\.pdf$/i.test(base) ? base : `${label}.pdf`;
};

/** Architects draw floor plans on 18x24 paper or bigger. A smaller page is likely a shrunk copy, and its scale note is then wrong. */
const FULL_SHEET_IN = 17.5;

/**
 * The scale to place a walk's plan at, when the page prints one, so cable lengths and the bar scale work with nobody
 * setting it (KAL-1014, on the OWNCS school's plans). Null when the page prints none, prints several, or is small
 * enough to be a shrunk copy: Plot then fits the page and asks for the scale, as before.
 */
async function printedPlaceAt(document: PlotDocument, sheet: Sheet, read: { readonly width: number; readonly height: number }, notesOn: () => Promise<readonly number[]>): Promise<{ native: number; target: number; label: string } | null> {
  if (Math.max(read.width, read.height) < FULL_SHEET_IN * 72) return null;
  const found = await notesOn().catch(() => []);
  const native = found[0];
  if (native === undefined || found.length > 1) return null;
  const fit = largestFittingScale({ pageWidthIn: read.width / 72, pageHeightIn: read.height / 72, native, view: viewportBoxInches(sheet), paper: document.printPaper === "ansiB" ? "half" : "arch-d" });
  return fit ? { native, target: fit.paperInPerWorldIn, label: fit.label } : null;
}

/** The scale the walk's own page is set to, on the largest standard scale that fits, else as a fit makes it. Null when it has none. */
function walkPlaceAt(document: PlotDocument, sheet: Sheet, read: { readonly width: number; readonly height: number }, page: WalkPage): { native: number; target: number; label: string } | null {
  const native = page.inPerRealIn;
  if (typeof native !== "number" || !(native > 0) || !Number.isFinite(native)) return null;
  const view = viewportBoxInches(sheet);
  const paper = document.printPaper === "ansiB" ? "half" : "arch-d";
  const fit = largestFittingScale({ pageWidthIn: read.width / 72, pageHeightIn: read.height / 72, native, view, paper });
  if (fit) return { native, target: fit.paperInPerWorldIn, label: fit.label };
  const target = native * Math.min((view.w * 72) / read.width, (view.h * 72) / read.height);
  return { native, target, label: scaleLabelOnPaper(target, paper) };
}

/** A page of the file as an Underlay. */
const planOf = (page: WalkPage, index: number, read: { readonly bytes: Uint8Array; readonly width: number; readonly height: number }): PlaceUnderlayInput => ({
  fileName: fileName(page, clean(page.pageId) || `Page ${index + 1}`), mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(read.bytes),
  page: 1, pageCount: 1, sourceWidth: read.width, sourceHeight: read.height, measured: false,
});

/** The Drawing Scale a Plot page had, with the drawing as big in the Viewport as a fit makes it: the size it had there. */
function plotPlaceAt(document: PlotDocument, sheet: Sheet, read: { readonly width: number; readonly height: number }, page: WalkPage): { native: number; target: number; label: string } | null {
  const native = page.plan?.inPerRealIn;
  // A page cut from the whole sheet only: the title block round an older page's plan would throw the size off.
  if (typeof native !== "number" || !(native > 0) || !Number.isFinite(native) || !planBox(page, "plot")) return null;
  const view = viewportBoxInches(sheet);
  const target = native * Math.min((view.w * 72) / read.width, (view.h * 72) / read.height);
  return { native, target, label: scaleLabelOnPaper(target, document.printPaper === "ansiB" ? "half" : "arch-d") };
}

/**
 * What importing this walk would do to the job, and the steps that do it. Nothing is written: the steps go to the
 * job as one undo step (applySteps on the command line, applyBatchWithHistory on the desk).
 */
export async function planWalkImport(document: PlotDocument, sent: WalkFile, picks: WalkPicks = {}, options: WalkOptions = {}): Promise<WalkPlan> {
  const walk: WalkFile = { ...sent, pkg: await withOwnPages(document, sent.pkg) };
  const actions: PlotAction[] = [];
  // What Walkthru itself says about the file (a picture page, a drawing it couldn't read) comes first.
  const notes: string[] = (walk.pkg.notes ?? []).map(clean).filter(Boolean);
  const turns = new Map<string, number>();
  // Plan page actions using `previewAction` (core only, no full syncStep per step, #672), then settle once at the end.
  let draft = document;
  const pageStep = (action: PlotAction) => {
    draft = previewAction({ document: draft, action });
    actions.push(action);
  };
  const initialSheetIds = new Set(allSheets(document).map((sheet) => sheet.id));
  const planSheetIds = new Set<string>();
  const pages: { page: string; sheet: string; title: string; isNew: boolean }[] = [];
  const sheetOfPage = new Map<string, Sheet>();
  const belowGradeByBuilding = new Map<string, Map<number, string>>();
  const buildings = new Map<string, string>();
  const boxes = new Map<string, Box>();
  /** This job's own printed pages, come back in a walk made from it. */
  const printed = new Map<string, WalkPage>();
  /** Where a spot of the file is on its Sheet's plan. None on a Sheet with no plan, but on a printed page of this job. */
  const spotOn: SpotOn = (pageId, sheet, point) => {
    const page = printed.get(pageId);
    if (page) return planAt(sheet, page, point);
    const plan = sheet.viewport.underlay;
    if (!plan) return undefined;
    const spot = spotInBox(shownSpot(point, turns.get(pageId) ?? 0), boxes.get(pageId));
    return underlayToViewport({ u: spot.x, v: spot.y }, plan.placement);
  };
  const scaled: string[] = [];
  const bring = pagesToBring(walk, notes);
  // What this walk sent before, when it is Walkthru's and this job has had it.
  const fromWalkthru = walk.pkg.sourceApp === "walkthru";
  const walkId = clean(walk.pkg.job?.suiteJobId);
  // A drawing that started in Survey and is sent again is read the same way. A job Survey got from Plot comes back as field changes instead.
  const startedInSurvey = walk.pkg.sourceApp === "survey" && !(walk.pkg.pages ?? []).some((page) => page.source?.app === "plot" || page.ownSheet);
  const keeps = fromWalkthru || startedInSurvey;
  const memory: Memory = keeps ? walkMemory(document, walkId) : { record: undefined, pages: new Map(), places: new Map(), devices: new Map(), closets: new Map(), marks: new Map(), plans: new Map(), fromSurvey: new Map() };
  const ticks = options.ticks ?? {};
  const older = Boolean(memory.record?.sentAt && clean(walk.pkg.exportedAt) && clean(walk.pkg.exportedAt) < memory.record.sentAt);
  // Its photos may have come by way of Survey since: a file from between the two is older for those alone.
  const photosAt = memory.record?.mediaAt;
  const olderPhotos = older || Boolean(photosAt && clean(walk.pkg.exportedAt) && clean(walk.pkg.exportedAt) < photosAt);
  const plans = keeps ? new WalkPlans({ was: memory.plans, older, ticks }) : undefined;
  const keyOfPage = new Map<string, string>();
  const placeOfKey = new Map<string, PagePlace>();
  const deletedPages = new Map<string, { readonly id: string; readonly words: string }>();
  const broughtBack = new Set<string>();
  const here = new Set(document.devices.map(deviceSuiteId));
  if (bring.some((page) => oldPlotPlan(page, walk.pkg.sourceApp))) {
    notes.push("An older Plot made this file, so its plans may show each symbol twice, once in gray. To fix that, export the job from Plot again and import the new file.");
  }
  // Names that fit keep themselves, so a cut name never takes one of them.
  for (const page of walk.pkg.pages ?? []) {
    const name = clean(page.building).replace(/\s+/g, " ");
    if (name && name.length <= BUILDING_MAX) buildings.set(name, name);
  }
  const fromSurvey: Record<string, string> = {};
  for (const [index, page] of bring.entries()) {
    const label = shownPageLabel(page, index);
    const title = withDocumentName(pageTitle(page, walk.pkg.sourceApp, walk.pkg.pages ?? []), page, walk.pkg.pages ?? []);
    const box = planBox(page, walk.pkg.sourceApp);
    const app = walk.pkg.sourceApp === "plot" ? `plot:${clean(walk.pkg.job?.suiteJobId)}` : walk.pkg.sourceApp;
    // A Survey drawing that came from a walk goes by the walk's name for it (walk-own-pages.ts).
    const key = walkPageKey(page, walk.pkg.sourceApp === "survey" && page.source?.app === "walkthru" ? "walkthru" : app);
    const own = page.ownSheet ? allSheets(draft).find((sheet) => sheet.id === page.ownSheet) : undefined;
    let had = own ?? (key ? allSheets(draft).find((sheet) => sheet.suitePage === key) : undefined);
    // Survey's name for the drawing is not the walk's: what the walk called the page stays known.
    const called = own ? "" : fromWalkthru ? title : key && memory.places.get(key)?.title;
    if (key && keeps) { keyOfPage.set(clean(page.pageId), key); placeOfKey.set(key, { ...placeOf(page), ...(called ? { title: called } : {}) }); if (page.cameFrom?.app === "survey" && clean(page.cameFrom.nativeId)) fromSurvey[key] = clean(page.cameFrom.nativeId); }
    if (key && !had && (memory.pages.has(key) || page.ownSheetGone)) {
      // Its Sheet was deleted here: it comes back only when the designer ticks it, and its devices with it.
      const id = `page:${key}`;
      const count = (walk.pkg.items ?? []).filter((item) => clean(item.pageId) === clean(page.pageId) && !here.has(clean(item.suiteId))).length;
      deletedPages.set(clean(page.pageId), { id, words: `${memory.pages.get(key) || title || label}${count ? `, with ${count} ${count === 1 ? "device" : "devices"}` : ""}` });
      if (!ticks[id]) continue;
      broughtBack.add(clean(page.pageId));
    }
    const pageIndex = Number.isInteger(page.pageIndex) ? page.pageIndex! : 0;
    if (had) {
      sheetOfPage.set(clean(page.pageId), had);
      if (own && page.source?.app === "plot") {
        printed.set(clean(page.pageId), page);
        pages.push({ page: label, sheet: drawingNumber(had.id), title: had.name, isNew: false });
        continue;
      }
      const file = walk.files[clean(page.file)];
      if (plans && key && file && !own) {
        const sheet = had;
        const steps = await plans.again(draft, sheet, key, file, pageIndex, async () => {
          const read = await onePagePdf(file, pageIndex, box);
          return typeof read === "string" ? undefined : planOf(page, index, read);
        });
        for (const step of steps) pageStep(step);
        if (steps.length) sheetOfPage.set(clean(page.pageId), had = allSheets(draft).find((one) => one.id === sheet.id)!);
      }
      // A Page made before Plot cut the drawing out holds the whole printed page: its spots stay as they are.
      const held = had.viewport.underlay?.source;
      if (box && held && Math.abs(held.width - box.width * (page.widthPt ?? 0)) < 1 && Math.abs(held.height - box.height * (page.heightPt ?? 0)) < 1) boxes.set(clean(page.pageId), box);
      turns.set(clean(page.pageId), await placedTurn(had) ?? await pageTurn(walk.files[clean(page.file)], pageIndex));
      pages.push({ page: label, sheet: drawingNumber(had.id), title: had.name, isNew: false });
      continue;
    }
    const pdf = walk.files[clean(page.file)];
    const picture = /\.(heic|heif|webp|png|jpe?g|gif|tiff?)$/i.exec(clean(page.file))?.[1];
    const read = picture ? `it is a ${picture.toUpperCase()} picture, and Plot reads PDF pages only` : pdf ? await onePagePdf(pdf, pageIndex, box) : "the file has no PDF for it";
    if (typeof read === "string") { notes.push(`${label} is left out: ${read}.`); continue; }
    turns.set(clean(page.pageId), read.turn);
    if (box && read.turn === 0) boxes.set(clean(page.pageId), box);
    const floorWords = clean(page.floor);
    let floor = parseFloor(page.floor);
    let floorReassigned = false;
    if (floorWords && floor === null) {
      notes.push(`${label} says "${floorWords}", which Plot can't read as a floor code. Plot keeps the label and uses floor 1 for tags and schedules. Set a code in Page Floor.`);
    } else if (floor !== null && floor < 0 && isPlainFloor(floor)) {
      // Two distinct below-grade names in the same building (e.g. "Basement" and "Cellar")
      // both parse to P1 (-1); place the second on the next free P-level so they stay separate (#562).
      const bKey = clean(page.building).toLowerCase();
      const normWord = floorWords.toLowerCase();
      const used = belowGradeByBuilding.get(bKey) ?? new Map<number, string>();
      belowGradeByBuilding.set(bKey, used);
      const claimedBy = used.get(floor);
      if (claimedBy && claimedBy.toLowerCase() !== normWord) {
        let next = floor - 1;
        while (next >= LOWEST_FLOOR && used.has(next)) next -= 1;
        if (next >= LOWEST_FLOOR) {
          const originalLabel = floorLabel(floor);
          floor = next;
          floorReassigned = true;
          notes.push(`${label} says floor "${floorWords}", which also maps to ${originalLabel}; Plot placed it on ${floorLabel(floor)} to keep it separate from "${claimedBy}".`);
        }
      }
      if (!used.has(floor)) used.set(floor, floorWords);
    }
    const before = new Set(allSheets(draft).map((sheet) => sheet.id));
    // No title: the floor's plan title, "Second Floor Plan", or the walk's own floor words when Plot can't parse them (#530) or reassigned a below-grade collision (#562).
    const fallbackTitle = floor !== null && !floorReassigned
      ? floorPlanTitle(floor)
      : (floorWords ? (/\bplan$/i.test(floorWords) ? floorWords : `${floorWords} Plan`) : floorPlanTitle(1));
    const floorCode = floor !== null ? floorLabel(floor) : "";
    const sheetName = title ? pageSheetName(title, floorWords, floorReassigned) : fallbackTitle;
    pageStep({ type: "createSheet", section: "B", name: sheetName, buildingFloor: floor ?? 1 });
    const made = allSheets(draft).find((sheet) => !before.has(sheet.id))!;
    planSheetIds.add(made.id);
    const building = clean(page.building).replace(/\s+/g, " ");
    if (building) {
      const known = buildings.has(building);
      const short = shortBuilding(building, buildings);
      if (short !== building && !known) notes.push(`"${building}" is over ${BUILDING_MAX} letters, so Plot calls that building "${short}".`);
      pageStep({ type: "setSheetBuilding", sheetId: made.id, building: short });
    }
    // The scale set in Walkthru, by a measured length or by hand, beats the words printed on the page.
    const given = fromWalkthru ? walkPlaceAt(document, made, read, page) : null;
    const atScale = walk.pkg.sourceApp === "plot" ? plotPlaceAt(document, made, read, page) : given ?? (!options.scaleNotes ? null : await printedPlaceAt(document, made, read, () => options.scaleNotes!(read.bytes, clean(page.pageId) || String(index))));
    if (atScale && !given && walk.pkg.sourceApp !== "plot") scaled.push(`${drawingNumber(made.id)} at ${printedScaleLabel(atScale.native)}`);
    pageStep({ type: "placeUnderlay", sheetId: made.id, ...planOf(page, index, read), ...(atScale ? { printed: atScale.native, placeAt: atScale } : {}) });
    if (walk.pkg.sourceApp === "plot" && typeof page.plan?.viewCones === "boolean") pageStep({ type: "setSheetLayerHidden", sheetId: made.id, layerId: LAYER_VIEW_CONES, hidden: !page.plan.viewCones });
    const importedFloorLabel = typeof page.floor === "string" && floorWords
      && (floor === null || (/[a-z]/i.test(floorWords) && floorWords.toLowerCase() !== floorCode.toLowerCase()))
      ? floorWords : undefined;
    pageStep({
      type: "setSuiteFields",
      sheetId: made.id,
      ...(key ? { suitePage: key } : {}),
      ...(clean(page.wing) ? { wing: clean(page.wing) } : {}),
      ...(importedFloorLabel ? { importedFloorLabel } : {}),
    });
    if (plans && key && pdf) await plans.added(key, pdf, pageIndex);
    const sheet = allSheets(draft).find((one) => one.id === made.id)!;
    sheetOfPage.set(clean(page.pageId), sheet);
    pages.push({ page: label, sheet: drawingNumber(sheet.id), title: sheet.name, isNew: true });
  }
  // The devices this job has already: what the walk changed on them since it last came.
  const used = new Set<string>();
  const sentNow: ResentItem[] = keeps ? (walk.pkg.items ?? []).map((item) => ({ suiteId: distinctWalkSuiteId(clean(item.suiteId), item, used), item, page: keyOfPage.get(clean(item.pageId)) })).filter((one) => one.suiteId) : [];
  if (scaled.length) notes.push(`Plot read the scale printed on ${scaled.length === 1 ? "a plan" : "each of these plans"}: ${scaled.join(", ")}. Measure one known length to check it.`);
  if (older) notes.push(`This file is older than the last one this job took from ${startedInSurvey ? "Survey" : "the walk"}.`);
  // Where a device was last put is read by the turn of that page, also when the walk took everything off it, or took it out.
  const turnOfPage = new Map([...keyOfPage].map(([id, key]) => [key, turns.get(id) ?? 0]));
  for (const { suiteId } of sentNow) {
    const key = memory.devices.get(suiteId)?.page;
    if (!key || turnOfPage.has(key)) continue;
    const sheet = allSheets(draft).find((one) => one.suitePage === key);
    turnOfPage.set(key, (sheet && await placedTurn(sheet)) ?? 0);
  }
  const onDevices = resentChanges({ document: draft, pkg: walk.pkg as Parameters<typeof resentChanges>[0]["pkg"], items: sentNow, turns, turnOfPage, sent: memory.devices, ticks, older });
  notes.push(...onDevices.notes);
  // A Category that only got a new name in the walk: its new devices start on the Block its others have here.
  const remembered = { ...options.remembered, ...Object.fromEntries([...onDevices.renamed].map(([name, { blockId }]) => [name, blockId])) };
  const ownKeys = new Map((walk.pkg.pages ?? []).flatMap((page) => (page.ownSheet ? [[walkPageKey(page) ?? "", page.ownSheet] as const] : [])));
  const sheetOfKey = (sheets: readonly Sheet[], key: string) => sheets.find((one) => (ownKeys.has(key) ? one.id === ownKeys.get(key) : one.suitePage === key));
  const hadPages = [...placeOfKey].flatMap(([key, place]) => {
    const sheet = sheetOfKey(allSheets(document), key);
    return sheet ? [{ key, sheetId: sheet.id, place }] : [];
  });
  // After the devices' own changes, which are told by the Tags they had, and before new devices, which take the page's place.
  const onPages = placeChanges({ document: onDevices.document, pages: hadPages, sent: memory.places, short: (building) => shortBuilding(building, buildings), ticks, older });
  const resent = { changes: [...(plans?.changes ?? []), ...onPages.changes, ...onDevices.changes], actions: [...onDevices.actions, ...onPages.actions], document: onPages.document };
  if (onPages.actions.length) for (const [pageId, sheet] of sheetOfPage) sheetOfPage.set(pageId, allSheets(resent.document).find((one) => one.id === sheet.id) ?? sheet);
  actions.push(...resent.actions);
  const deleted: Deleted = { memory, ticks, left: new Set([...deletedPages.keys()].filter((id) => !broughtBack.has(id))), back: broughtBack, rows: [] };
  const found = fromWalkthru ? closetsOfWalk(resent.document, walk, sheetOfPage, spotOn, deleted, notes) : { items: new Set<WalkItem>(), list: [] };
  const closets = placeWalkClosets(resent.document, found.list, new Set((walk.pkg.pages ?? []).map((page) => clean(page.building).toLowerCase()).filter(Boolean)).size > 1, notes);
  const typicals = fromWalkthru ? walkTypicals(resent.document, { picks: options.typicals ?? {}, remembered: options.rememberedTypicals ?? {}, ...(options.library ? { library: options.library } : {}) }) : undefined;
  const placed = placeItems(resent.document, walk, sheetOfPage, spotOn, picks, notes, { ...options, remembered }, deleted, found.items, typicals);
  // Before the devices, so each one runs to its closet from the start.
  actions.push(...closetNamesClear(resent.document, closets.actions, sheetOfPage, placed.drops));
  actions.push(...(typicals?.actions() ?? []));
  if (placed.drops.length > 0) {
    // Batch all device drops into one dropDevice action so syncStep runs once instead of once per device (#672).
    const [first, ...more] = placed.drops;
    actions.push({ type: "dropDevice", ...first!, ...(more.length ? { more } : {}) });
  }
  const marks = new Map<string, NonNullable<ReturnType<typeof markupShape>>[]>();
  const cameBefore = new WalkMarks({ was: memory.marks, older });
  /** By Sheet, the marks that move together on site, by their group's id. */
  const groups = new Map<string, Map<string, string[]>>();
  const marksLeftOut = new Set<string>();
  const cannotDraw = new Map<string, string[]>();
  const linksNowhere = new Map<string, number>();
  const recordings = new Map<string, number>();
  const marksDeleted = new Map<string, number>();
  const pageOf = new Map(bring.map((page) => [clean(page.pageId), page]));
  const landing: PageLanding = (pageId) => {
    const sheet = sheetOfPage.get(clean(pageId));
    if (!sheet || !spotOn(clean(pageId), sheet, { x: 0, y: 0 })) return undefined;
    return { sheetId: sheet.id, toPlan: (point) => spotOn(clean(pageId), sheet, point)! };
  };
  const survey = walk.pkg.sourceApp === "survey";
  // A Category left out of the walk is named in the review. It gets no pins when the walk's pages come by way of Survey.
  const walkPages = new Set((walk.pkg.pages ?? []).filter((page) => page.source?.app === "walkthru").map((page) => clean(page.pageId)));
  const leftOutBefore = new Set((document.walks ?? []).flatMap((one) => one.leftOut ?? []));
  const surveyPins = survey ? (walk.pkg.items ?? []).flatMap((item) => {
    const id = clean(item.suiteId);
    // One deleted here is offered back in the review.
    if (memory.devices.has(id) || walkPages.has(clean(item.pageId)) && leftOutBefore.has(clean(item.library?.categoryName))) return [];
    if (!id || !isFraction(item.position) || placed.list.some((entry) => entry.suiteId === id) ||
        draft.devices.some((device) => deviceSuiteId(device) === id)) return [];
    return [{ kind: "pin", id: `survey-marker:${id}`, pageId: item.pageId, position: item.position,
      label: clean(item.tag) || "Survey marker" }];
  }) : [];
  for (const raw of [...inkInOnePiece(walk.pkg.annotations ?? []), ...surveyPins]) {
    const block = walk.pkg.sourceApp === "plot" ? raw as { tag?: string; typeName?: string; shape?: string } | null : null;
    if (block && !block.shape && clean(block.typeName)) {
      notes.push(`${clean(block.tag) || clean(block.typeName)} is a Block with no Category, so it stays in the plan's picture.`);
      continue;
    }
    const mark = walkMarkup(raw);
    if (mark && deleted.left.has(mark.pageId)) continue;
    const sheet = mark && sheetOfPage.get(mark.pageId);
    // A mark this job sent the walk itself keeps its look here.
    if (mark && sheet?.shapes.some((shape) => shape.id === mark.id)) continue;
    const id = mark && fieldMarkId(mark);
    const shapes = mark && sheet && landing(mark.pageId) ? drawnMark(sheet, mark, id!, landing, pageOf.get(mark.pageId)?.widthPt) : [];
    if (!sheet || !shapes.length) {
      if (mark) marksLeftOut.add(mark.pageId);
      if (sheet && isKnownLeftOut(mark?.shape)) cannotDraw.set(drawingNumber(sheet.id), [...cannotDraw.get(drawingNumber(sheet.id)) ?? [], mark.shape]);
      else notes.push(`A ${survey ? "Survey" : walk.pkg.sourceApp === "plot" ? "Plot" : "Walkthru"} mark has no supported shape or page, so Plot left it out.`);
      continue;
    }
    if ((mark as LookedMarkup).audio) recordings.set(drawingNumber(sheet.id), (recordings.get(drawingNumber(sheet.id)) ?? 0) + 1);
    if (shapes[0]!.link?.kind === "page" && !shapes[0]!.link.sheetId) linksNowhere.set(drawingNumber(sheet.id), (linksNowhere.get(drawingNumber(sheet.id)) ?? 0) + 1);
    if (keeps) cameBefore.add(sheet, mark, id!, shapes);
    const existing = marks.get(sheet.id) ?? [];
    const absent = shapes.filter((shape) => ![...sheet.shapes, ...existing].some((entry) => entry.id === shape.id));
    const goneHere = (raw as { readonly goneHere?: true }).goneHere === true || Boolean(mark.id && markDeletedHere(sheet, mark.id)) ||
      (keeps && initialSheetIds.has(sheet.id) && cameBefore.goneSince(sheet, mark, id!));
    const gone = absent.filter((shape) => goneHere || markDeletedHere(sheet, shape.id));
    if (gone.length) marksDeleted.set(sheet.id, (marksDeleted.get(sheet.id) ?? 0) + 1);
    const fresh = ticks[deletedMarksId(sheet.id)] === true ? absent : absent.filter((shape) => !gone.includes(shape));
    if (fresh.length) marks.set(sheet.id, [...existing, ...fresh]);
    const groupId = clean((mark as LookedMarkup).groupId);
    if (groupId && fresh.length) {
      const here = groups.get(sheet.id) ?? new Map<string, string[]>();
      here.set(groupId, [...here.get(groupId) ?? [], ...fresh.map((shape) => shape.id)]);
      groups.set(sheet.id, here);
    }
  }
  for (const [sheetId, count] of marksDeleted) deleted.rows.push({ id: deletedMarksId(sheetId), words: `${count} drawn ${count === 1 ? "mark" : "marks"} on ${drawingNumber(sheetId)}`, ticked: ticks[deletedMarksId(sheetId)] === true });
  for (const [page, kinds] of cannotDraw) notes.push(marksLeftOutWords(kinds, page, survey ? "Survey" : "Walkthru"));
  for (const [page, count] of recordings) notes.push(recordingWords(count, page, survey ? "Survey" : "Walkthru"));
  for (const [page, count] of linksNowhere) notes.push(linksNowhereWords(count, page));
  if (keeps) cameBefore.cutAway(sheetOfPage.values());
  // A mark that changed brings its own new pieces.
  const marksChanged = cameBefore.changes(resent.document, ticks);
  actions.push(...marksChanged.actions);
  const bringsOwn = new Set(marksChanged.actions.flatMap((action) => (action.type === "addFieldMarks" ? action.shapes.map((shape) => shape.id) : [])));
  for (const [sheetId, shapes] of marks) if (bringsOwn.size) marks.set(sheetId, shapes.filter((shape) => !bringsOwn.has(shape.id)));
  for (const [sheetId, shapes] of marks) {
    if (!shapes.length) continue;
    const together = [...groups.get(sheetId) ?? []].map(([group, shapeIds]) => ({ id: group, shapeIds }));
    actions.push({ type: "addFieldMarks", sheetId, shapes, ...(together.length ? { groups: together } : {}) });
  }
  const attachments = collectMedia({ items: walk.pkg.items ?? [], media: walk.pkg.media ?? [], files: walk.files }, notes);
  const mediaHere: NewMedia[] = [];
  // A photo the walker deleted or gave to another device comes off this one, with a tick the designer can take away.
  const said = mediaSaid(walk.pkg);
  const mediaNow = new Map<string, readonly string[]>();
  const mediaChanges: WalkChange[] = [];
  for (const { suiteId, item } of sentNow) {
    const device = document.devices.find((one) => deviceSuiteId(one) === suiteId);
    const before = memory.record?.devices[suiteId]?.media;
    const { off, now } = mediaTakenOff(device?.jobAttachments ?? [], (item.mediaIds ?? []).map(clean).filter(Boolean), before, said);
    if (now.length || before) mediaNow.set(suiteId, olderPhotos && before ? before : now);
    if (!device || !off.length) continue;
    const id = `media:${suiteId}`;
    const ticked = ticks[id] ?? !olderPhotos;
    mediaChanges.push({ id, kind: "media", tag: device.name, words: `Take ${mediaWords(off)} off ${device.name}`, ticked });
    if (!ticked) continue;
    const gone = new Set(off.map((entry) => entry.mediaId));
    const photo = walkPhoto((device.jobAttachments ?? []).filter((entry) => !gone.has(entry.mediaId)));
    actions.push({ type: "keepJobItemData", key: suiteId, bySuite: true, takeOff: [...gone], ...(photo ? { photo } : {}) });
  }
  for (const { suiteId, attachments: entries, evidence, description, had } of placed.itemData) {
    const all = entries.flatMap((id) => attachments.get(id) ?? []);
    // One the field took off stays off, unless the walk gives it to this device anew.
    const stayOff = new Set((had?.fieldMediaOff ?? []).filter((id) => olderPhotos || memory.record?.devices[suiteId]?.media?.includes(id)));
    const found = had ? newMedia(had.jobAttachments, all.filter((entry) => !stayOff.has(entry.mediaId))) : all;
    if (had && found.length) mediaHere.push({ tag: had.name, media: found.map(({ kind, file }) => ({ kind, file })) });
    const photo = walkPhoto(found);
    if (found.length || evidence) actions.push({ type: "keepJobItemData", key: suiteId, bySuite: true, ...(found.length ? { attachments: found } : {}), ...(photo ? { photo } : {}), evidence, description });
  }
  let work = actions.length > 0 ? applyActionsInOneSync(document, actions) : document;
  // The picture of a Plot plan shows the Devices, red lines and Keynotes that now sit over it: their layers go off, so none shows twice.
  const landed = new Set(placed.list.map((one) => one.suiteId));
  for (const page of boxes.size ? bring : []) {
    const pageId = clean(page.pageId);
    const sheet = sheetOfPage.get(pageId);
    if (!sheet || !planSheetIds.has(sheet.id) || !boxes.has(pageId)) continue;
    const items = (walk.pkg.items ?? []).filter((item) => clean(item.pageId) === pageId);
    const off = [
      ...(items.every((item) => landed.has(clean(item.suiteId))) ? page.plan?.itemLayers ?? [] : []),
      ...(sameNotes(allSheets(work).find((one) => one.id === sheet.id), page) ? [page.plan?.notes?.layer] : []),
      ...(marksLeftOut.has(pageId) ? [] : page.plan?.markLayers ?? []),
    ].filter((name): name is string => typeof name === "string");
    if (!off.length) continue;
    const action: PlotAction = { type: "setPlanLayers", sheetId: sheet.id, off };
    actions.push(action);
    work = previewAction({ document: work, action });
  }
  // The Tags the job ends with: one taken or blank took Plot's next Tag.
  const deviceBySuite = new Map(work.devices.map((d) => [deviceSuiteId(d), d]));
  const devices = placed.list.map((one) => {
    const device = deviceBySuite.get(one.suiteId);
    const tag = device?.name ?? one.asked;
    if (!one.asked) notes.push(`A ${one.block} on ${one.sheet} had no Tag, so it is ${tag}.`);
    else if (tag !== one.asked) notes.push(takenTagNote(one.asked, tag, one.category));
    return { tag, block: one.block, sheet: one.sheet, suiteId: one.suiteId };
  });
  // Discipline, detail, and diagram Sheets Plot creates as side effects of dropping those devices (e.g. C01, D01, G01, L01, O01).
  const addedSheets = allSheets(work)
    .filter((sheet) => !initialSheetIds.has(sheet.id) && !planSheetIds.has(sheet.id))
    .map((sheet) => ({
      sheet: drawingNumber(sheet.id),
      title: sheet.titleBlock.drawingTitle || sheet.name || "",
    }));
  const gone = keeps ? goneFromWalk(document, memory, lostOf(walk.pkg), new Set(sentNow.map((one) => one.suiteId)), new Set(keyOfPage.values())) : [];
  gone.push(...cameBefore.gone(sheetOfPage.values(), keeps ? memory.record?.marks : undefined));
  const changes = [...resent.changes, ...mediaChanges, ...marksChanged.changes];
  const notInJob = [...placed.notInJob.values()].map((one) => ({ ...one, count: one.tags.length, tags: one.tags.filter(Boolean) }));
  // An older file's note is not news, and a blank one takes none away.
  const walkNote = keeps && walkId && !older ? clean(walk.pkg.job?.note) : "";
  const newNote = walkNote && walkNote !== memory.record?.note ? walkNote : "";
  if (keeps && walkId && (actions.length > 0 || newNote)) {
    for (const [name, { deviceIds }] of onDevices.renamed) {
      const action: PlotAction = { type: "takeCategory", deviceIds, walkCategory: name.split(",")[0]!.trim() };
      actions.push(action);
      work = previewAction({ document: work, action });
    }
    const landedNow = new Map(devices.map((one) => [one.suiteId, one.tag]));
    const tagHere = ({ suiteId, item }: ResentItem): string | undefined => {
      const was = memory.devices.get(suiteId);
      return landedNow.get(suiteId) ?? (was && clean(item.tag) === (was.tag ?? "") ? was.tagHere : undefined);
    };
    const titles = new Map([...allSheets(work).flatMap((sheet) => (sheet.suitePage ? [[sheet.suitePage, sheet.name] as const] : [])), ...[...ownKeys].flatMap(([key]) => { const sheet = sheetOfKey(allSheets(work), key); return sheet ? [[key, sheet.name] as const] : []; })]);
    const marksNow = cameBefore.record(work, new Set([...marks.values()].flatMap((shapes) => shapes.map((shape) => shape.id))));
    const plansNow = plans!.record((key) => sheetOfKey(allSheets(work), key));
    const record: WalkRecord = {
      id: walkId,
      ...(startedInSurvey ? { app: "survey" as const } : {}),
      ...(older ? { sentAt: memory.record!.sentAt } : clean(walk.pkg.exportedAt) ? { sentAt: clean(walk.pkg.exportedAt) } : {}),
      ...(photosAt && olderPhotos ? { mediaAt: photosAt } : {}),
      ...(walkNote || memory.record?.note ? { note: walkNote || memory.record?.note } : {}),
      pages: Object.fromEntries([...keyOfPage.values()].flatMap((key) => (titles.has(key) ? [[key, titles.get(key)!]] : []))),
      places: Object.fromEntries([...placeOfKey].filter(([key]) => titles.has(key))),
      devices: Object.fromEntries(sentNow.filter((one) => deviceBySuite.has(one.suiteId)).map((one) => [one.suiteId, { ...sentOf(one, tagHere(one)), ...(mediaNow.has(one.suiteId) ? { media: mediaNow.get(one.suiteId)! } : {}) }])),
      leftOut: [...new Set([...notInJob.filter((one) => !one.blockId && one.count > 0).map((one) => one.category), ...(memory.record?.leftOut ?? []).filter((name) => !notInJob.some((one) => one.category === name))])],
      ...(Object.keys(closets.ids).length ? { closets: closets.ids } : {}),
      ...(Object.keys(marksNow).length ? { marks: marksNow } : {}),
      ...(Object.keys(plansNow).length ? { plans: plansNow } : {}),
      ...(Object.keys(fromSurvey).length ? { fromSurvey } : {}),
    };
    const action: PlotAction = { type: "keepWalk", walk: record };
    actions.push(action);
    work = previewAction({ document: work, action });
  }
  const counts = new Map<string, number>();
  for (const one of devices) counts.set(one.block, (counts.get(one.block) ?? 0) + 1);
  return {
    pages,
    addedSheets,
    devices,
    byBlock: [...counts].map(([block, count]) => ({ block, count })),
    ...(closets.closets.length ? { closets: closets.closets.map(({ sheetId, ...one }) => ({ ...one, sheet: drawingNumber(sheetId) })) } : {}),
    notInJob,
    ...(typicals?.rows().length ? { typicals: typicals.rows() } : {}),
    labels: Object.fromEntries(document.stencil.blocks.filter((block) => counts.has(block.name)).map((block) => [block.name, labelOf(document, block)])),
    alreadyHere: { count: placed.alreadyHere.length, tags: placed.alreadyHere.filter(Boolean) },
    ...(changes.length ? { changes } : {}),
    ...(deletedPages.size || deleted.rows.length ? { deletedHere: [...[...deletedPages.values()].map((one) => ({ ...one, ticked: ticks[one.id] === true })), ...deleted.rows] } : {}),
    ...(gone.length ? { gone } : {}),
    ...(startedInSurvey ? { survey: true as const } : {}),
    ...(newNote ? { walkNote: newNote } : {}),
    ...(mediaHere.length ? { newMedia: mediaHere } : {}),
    notes: [...notes, ...placed.notes],
    actions,
    after: work,
  };
}

/** The tick that brings back a page's marks the designer deleted. */
const deletedMarksId = (sheetId: string): string => `marks:${sheetId}`;

/** The devices the walker deleted in a duplicate of a walk: the duplicate never brought them, so its file says which. */
const lostOf = (pkg: WalkPackage): ReadonlySet<string> =>
  new Set([pkg.job, ...(pkg.pages ?? []).map((page) => page.job)].flatMap((job) => (Array.isArray(job?.gone) ? job.gone.map(clean) : [])));

/** The pages and devices a walk brought here before and no longer has. They stay: the designer decides. */
function goneFromWalk(document: PlotDocument, { record, devices: sent }: Memory, lost: ReadonlySet<string>, items: ReadonlySet<string>, pages: ReadonlySet<string>): string[] {
  const sheets = allSheets(document).filter((sheet) => sheet.suitePage && Object.hasOwn(record?.pages ?? {}, sheet.suitePage) && !pages.has(sheet.suitePage));
  const devices = document.devices.filter((device) => {
    const id = deviceSuiteId(device);
    return !items.has(id) && (Object.hasOwn(record?.devices ?? {}, id) || (lost.has(id) && sent.has(id)));
  });
  return [
    ...sheets.map((sheet) => `${drawingNumber(sheet.id)}${sheet.name ? `, ${sheet.name}` : ""}`),
    ...devices.map((device) => `${device.name}${device.placement.kind === "placed" ? ` on ${drawingNumber(device.placement.sheetId)}` : ""}`),
  ];
}

/**
 * Commit the exact result the review showed. Measuring the plans only changes
 * display settings, so it needn't run device placement and schedule layout again.
 */
export async function settleWalkImport(
  before: PlotDocument,
  plan: WalkPlan,
  measure: (underlay: Underlay) => Promise<PlanMeasure | null | undefined>,
): Promise<PlotDocument> {
  let after = plan.after ?? applyActionsInOneSync(before, plan.actions);
  const steps = await unmeasuredPlanSteps(after, measure);
  for (const action of steps) after = previewAction({ document: after, action });
  return after;
}

/**
 * The reviewed walk, on the job as it stands. Plot writes to the open job by itself too (where each Tag settled just
 * after the job opened, the view stamped by a save), and the plans take a while to measure. So when the job moved on
 * since the review, the import is worked out again on it, and nothing done in between is lost. `latest` gives the
 * open job, and throws when it is another one.
 */
export async function settleWalkOnLatest(input: {
  before: PlotDocument;
  plan: WalkPlan;
  latest: () => PlotDocument;
  replan: (document: PlotDocument) => Promise<WalkPlan>;
  measure: (underlay: Underlay) => Promise<PlanMeasure | null | undefined>;
}): Promise<{ before: PlotDocument; plan: WalkPlan; after: PlotDocument }> {
  // A second pass reads no plan twice.
  const measured = new Map<string, Promise<PlanMeasure | null | undefined>>();
  const measure = (underlay: Underlay): Promise<PlanMeasure | null | undefined> => {
    const key = JSON.stringify([underlay.source.page, underlay.clip ?? null, underlay.source.bytesBase64]);
    let found = measured.get(key);
    if (!found) measured.set(key, found = input.measure(underlay));
    return found;
  };
  let { before, plan } = input;
  for (;;) {
    const now = input.latest();
    if (now !== before) {
      before = now;
      plan = await input.replan(before);
    }
    const after = await settleWalkImport(before, plan, measure);
    if (input.latest() === before) return { before, plan, after };
  }
}

/**
 * Turn Walkthru marks into the same page geometry as Survey marks.
 */
/** A mark as the Shapes that stand for it, with its own look: a mark on three lines of words is three. */
function drawnMark(sheet: Sheet, mark: KvjobMarkup, id: string, landing: PageLanding, widthPt = 0) {
  const { bleed, ...rest } = mark as LookedMarkup;
  // A mark that runs off its page: `points` stop at the edge, which would bend it, and `bleed` is where it goes.
  const looked: LookedMarkup = bleed && bleed.length === rest.points.length && bleed.every(isFraction) ? { ...rest, points: bleed } : rest;
  const { toPlan } = landing(mark.pageId)!;
  // How far one point of the page reaches on the plan, whichever way the page is turned.
  const [a, b] = [toPlan({ x: 0, y: 0 }), toPlan({ x: 0.1, y: 0 })];
  const inPerPt = widthPt > 0 ? Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn) / (widthPt * 0.1) : 1 / 72;
  const note = stickyShape({ id, layerId: LAYER_FIELD_MARKS }, looked, toPlan);
  if (note) return withWalkFacts([note], looked);
  const line = markupShape(sheet, {}, { ...looked, shape: "line", points: looked.points.length > 1 ? looked.points : [] }, id, toPlan);
  const words = line && wordMarkShapes(line, looked, inPerPt, toPlan);
  if (words) return withWalkFacts(words, looked);
  const placed = line && placedShape(line, looked, inPerPt, toPlan, landing);
  if (placed) return withWalkFacts([placed], looked);
  const shape = markupShape(sheet, {}, { ...looked, shape: markKind(looked) }, id, toPlan);
  return shape ? withWalkFacts(measureShapes(markLook(shape, looked, inPerPt, toPlan), looked, inPerPt), looked) : [];
}

function walkMarkup(raw: unknown): KvjobMarkup | undefined {
  if (!raw || typeof raw !== "object") return;
  const mark = raw as Partial<KvjobMarkup> & { position?: Fraction; source?: Source; label?: string; type?: string };
  const kind = mark.shape ?? mark.type ?? mark.kind;
  const point = mark.points?.[0] ?? mark.position;
  const id = clean(mark.id) || clean(mark.source?.nativeId) || undefined;
  const pageId = clean(mark.pageId);
  if (kind === "callout" && (mark.points?.length ?? 0) >= 2) {
    return { ...mark, kind: "markup", shape: "callout", id, pageId, points: mark.points!, text: clean(mark.text) || clean(mark.label), color: mark.color };
  }
  if (kind === "pin" || kind === "note" || kind === "callout") {
    return { kind: "markup", shape: "text", id, pageId, points: point ? [point] : [], text: clean(mark.text) || clean(mark.label) || (kind === "pin" ? "Pin" : ""), color: mark.color };
  }
  return { ...mark, kind: "markup", shape: kind as KvjobMarkup["shape"], id, pageId, points: mark.points ?? (point ? [point] : []) };
}

type WalkDrop = {
  readonly sheetId: string;
  readonly blockId: string;
  readonly xIn: number;
  readonly yIn: number;
  readonly tag?: string;
  readonly suiteId: string;
  readonly wing?: string;
  readonly location?: string;
  readonly walkCategory?: string;
  readonly typicalId?: string;
};
/** A Tag the job had already, said with the walk's own name for the device: "The new camera is C-1-07." */
function takenTagNote(asked: string, tag: string, category: string): string {
  const what = category === NO_CATEGORY ? "The new device" : /s$/i.test(category) ? `The new device in ${category}` : `The new ${/^[A-Z][a-z]/.test(category) ? category[0]!.toLowerCase() + category.slice(1) : category}`;
  return `${asked} is already used in this job. ${what} is ${tag}.`;
}

type Memory = ReturnType<typeof walkMemory>;
/** What the designer deleted here: pages left out whole (`left`) or ticked back in (`back`), and the row for each device. */
type Deleted = { readonly memory: Memory; readonly ticks: Readonly<Record<string, boolean>>; readonly left: ReadonlySet<string>; readonly back: ReadonlySet<string>; readonly rows: { id: string; words: string; ticked: boolean }[] };
type Unmatched = { category: string; tags: string[]; choices: WalkChoice[]; blockId?: string; block?: string; total: number; auto?: boolean };
type Placed = { itemData: { suiteId: string; attachments: readonly string[]; evidence?: FieldEvidence; description?: string; had?: Device }[]; list: { suiteId: string; asked: string; block: string; sheet: string; category: string }[]; drops: WalkDrop[]; notInJob: Map<string, Unmatched>; alreadyHere: string[]; notes: string[] };

const devicesWord = (n: number): string => (n === 1 ? "device" : "devices");

/** What a walk's import leaves out, in words: "5 × Network drop", "2 × Gas and 1 device with no Category". Empty when nothing is. */
export function leftOutWords(plan: Pick<WalkPlan, "notInJob">): string {
  const parts = plan.notInJob.filter((one) => !one.blockId && one.count > 0).map((one) => {
    // The walk's own word for it, untouched: a cut or added s turned "Gas" into "1 Ga".
    return one.category === NO_CATEGORY ? `${one.count} ${devicesWord(one.count)} with no Category` : `${one.count} × ${one.category}`;
  });
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0] ?? "";
}

/** The sentence on what was left out, for the message after an import. */
export function leftOutSentence(plan: Pick<WalkPlan, "notInJob">): string {
  const words = leftOutWords(plan);
  const count = plan.notInJob.reduce((sum, one) => sum + (one.blockId ? 0 : one.count), 0);
  return words ? ` ${words} ${count === 1 ? "was" : "were"} left out.` : "";
}

/** The new photos, videos and voice notes for devices the job had, in words: "2 photos". Empty when there are none. */
export const newMediaWords = (plan: Pick<WalkPlan, "newMedia">): string => mediaWords((plan.newMedia ?? []).flatMap((one) => one.media));

/** What an import changed on devices the job had, for the message after: " 3 changes from the walk made. 2 photos added." */
export function changedSentence(plan: Pick<WalkPlan, "changes" | "newMedia" | "walkNote" | "survey">): string {
  const n = (plan.changes ?? []).filter((one) => one.ticked).length;
  const media = newMediaWords(plan);
  return `${n ? ` ${n} ${n === 1 ? "change" : "changes"} from ${plan.survey ? "Survey" : "the walk"} made.` : ""}${media ? ` ${media} added.` : ""}${plan.walkNote ? ` ${plan.survey ? "Survey" : "The walk"}'s note is kept with this job.` : ""}`;
}

/** The same for a new job: how many devices came in, then what was left out. */
export function addedSentence(plan: Pick<WalkPlan, "notInJob" | "devices" | "closets">): string {
  const n = plan.devices.length;
  const added = [plan.closets?.length ? closetsWords(plan.closets.length) : "", n ? `${n} ${devicesWord(n)}` : ""].filter(Boolean).join(" and ");
  return `${added ? ` ${added} added.` : ""}${leftOutSentence(plan)}`;
}

const NO_CATEGORY = "No Category";

/** The words an item's Category goes by in the review: "Cameras", or "Cameras, PTZ" with a Type. */
export const walkCategoryWords = (item: WalkItem): string => [clean(item.library?.categoryName), clean(item.library?.typeName)].filter(Boolean).join(", ") || NO_CATEGORY;

/** A Block as the Blocks panel names it: "Card reader (CR)", or "Verkada CD43" when the words are the code. */
function labelOf(document: PlotDocument, block: Block): string {
  const word = blockWord(block, document.stencil.series.find((one) => one.id === block.seriesId)?.name ?? "");
  return word === block.name ? word : `${word} (${block.name})`;
}

/**
 * The Blocks a user may pick for an item: its Category's when Plot has that Category, else every Block in a Category.
 * An everyday word is a looser match, so it offers every Block too, its own Category's first.
 */
function choicesFor(document: PlotDocument, match: ReturnType<typeof categoryMatch>): WalkChoice[] {
  const own = match?.category;
  const byName = (list: WalkChoice[]) => list.sort((a, b) => a.name.localeCompare(b.name));
  const of = (category: Category, group?: string) => byName(document.stencil.blocks
    .filter((block) => block.categoryId === category.id)
    .map((block) => ({ blockId: block.id, name: block.name, label: labelOf(document, block), ...(group ? { group } : {}) })));
  if (own && match.by !== "word") return of(own);
  const rest = document.stencil.categories.filter((one) => one !== own).sort((a, b) => a.name.localeCompare(b.name));
  return [...(own ? [own] : []), ...rest].flatMap((one) => of(one, one.name));
}

/** The Block a Category starts on when the walk names none, and whether the user picked it in this review. Null leaves it out. */
function startBlock(document: PlotDocument, item: WalkItem, row: Unmatched, match: ReturnType<typeof categoryMatch>, picks: WalkPicks, options: WalkOptions, leftOut: readonly string[] | undefined): { block: Block | null; auto: boolean } {
  const offered = (id: string | undefined) => (id && row.choices.some((one) => one.blockId === id) ? document.stencil.blocks.find((one) => one.id === id) : undefined);
  const picked = picks[row.category];
  if (picked !== undefined) return { block: offered(picked) ?? null, auto: false };
  // Left out of this job the last time: it stays out until the designer picks a Block for it.
  if (leftOut?.includes(row.category)) return { block: null, auto: false };
  const block = offered(options.remembered?.[row.category]) ?? blockForItem(document, item) ?? (match ? plainBlockOf(document, match.category, clean(item.library?.categoryName)) : undefined);
  return { block: block ?? null, auto: Boolean(block) };
}

/**
 * The walk's IT closets with a spot in this job, and the items they came as. One this job had from the walk already is
 * not brought again, and one the designer deleted here comes back only when ticked.
 */
function closetsOfWalk(document: PlotDocument, walk: WalkFile, sheetOfPage: ReadonlyMap<string, Sheet>, spotOn: SpotOn, deleted: Deleted, notes: string[]): { items: ReadonlySet<WalkItem>; list: WalkClosetIn[] } {
  const items = new Set((walk.pkg.items ?? []).filter((item) => isClosetItem(document, item)));
  const here = new Set((document.closets ?? []).map((closet) => closet.id));
  const list: WalkClosetIn[] = [];
  const nodes = [
    ...[...items].map((item) => ({ nodeId: clean(item.source?.nativeId) || clean(item.suiteId), name: clean(item.tag), category: clean(item.library?.categoryName), location: clean(item.location), pageId: clean(item.pageId), position: item.position, media: item.mediaIds?.length ?? 0 })),
    ...(walk.pkg.closets ?? []).map((one) => ({ nodeId: clean(one.closetId), name: clean(one.name), category: "", location: clean(one.location), pageId: clean(one.pageId), position: one.position, media: 0 })),
  ];
  for (const { pageId, position, media, ...node } of nodes) {
    const sheet = sheetOfPage.get(pageId);
    if (deleted.left.has(pageId) || !node.nodeId) continue;
    const name = node.name || "A closet";
    const was = deleted.memory.closets.get(node.nodeId);
    if (was && here.has(was)) continue;
    if (was && !deleted.back.has(pageId)) {
      const id = `closet:${node.nodeId}`;
      const ticked = deleted.ticks[id] === true;
      deleted.rows.push({ id, ticked, words: `${name}${sheet ? ` on ${drawingNumber(sheet.id)}` : ""}` });
      if (!ticked) continue;
    }
    const at = sheet?.viewport.underlay && isFraction(position) ? spotOn(pageId, sheet, position) : undefined;
    if (!sheet || !at) { notes.push(`${name} has no spot on a plan in this import, so it is left out.`); continue; }
    if (media > 0) notes.push(`${name} comes in as a closet. Its photos and recordings stay in Walkthru.`);
    list.push({ ...node, sheet, at });
  }
  return { items, list };
}

/** Collect each item as a batched dropDevice entry with its Wing and Location. */
function placeItems(document: PlotDocument, walk: WalkFile, sheetOfPage: ReadonlyMap<string, Sheet>, spotOn: SpotOn, picks: WalkPicks, notes: string[], options: WalkOptions, deleted: Deleted, closets: ReadonlySet<WalkItem>, typicals?: WalkTypicals): Placed {
  const out: Placed = { itemData: [], list: [], drops: [], notInJob: new Map(), alreadyHere: [], notes: [] };
  // The shared ids ALREADY in the job before this import, with the Tag each goes by here.
  const existing = new Map(document.devices.map((device) => [deviceSuiteId(device), device.name]));
  const usedInFile = new Set<string>();
  const taken = new Set(document.devices.map((device) => device.name.trim().toLowerCase()));
  const pageOf = new Map((walk.pkg.pages ?? []).map((page) => [clean(page.pageId), page]));
  const ownPages = new Set((walk.pkg.pages ?? []).flatMap((page) => (page.ownSheet ? [clean(page.pageId)] : [])));
  for (const item of walk.pkg.items ?? []) {
    if (closets.has(item)) continue;
    const tag = clean(item.tag);
    const suiteId = distinctWalkSuiteId(clean(item.suiteId), item, usedInFile);
    // One with no Tag, or a taken one, has the Tag Plot gave it: it keeps that when it comes back, unless another has it now.
    const before = deleted.memory.devices.get(suiteId);
    const given = before?.tagHere && tag === (before.tag ?? "") && !taken.has(before.tagHere.toLowerCase()) ? before.tagHere : undefined;
    const name = given || tag || "A device";
    if (suiteId && existing.has(suiteId)) {
      out.alreadyHere.push(existing.get(suiteId) ?? tag);
      if (item.mediaIds?.length) {
        const device = document.devices.find((one) => deviceSuiteId(one) === suiteId);
        if (device) out.itemData.push({ suiteId, attachments: item.mediaIds.map(clean), had: device });
      }
      continue;
    }
    if (deleted.left.has(clean(item.pageId))) continue;
    // On a page this job sent, an item under an id that is not its Node's own is a device this job sent, and it is gone here.
    const sentHere = ownPages.has(clean(item.pageId)) && Boolean(clean(item.source?.nativeId)) && clean(item.source?.nativeId) !== suiteId;
    if (suiteId && (sentHere || deleted.memory.devices.has(suiteId)) && !deleted.back.has(clean(item.pageId))) {
      const id = `back:${suiteId}`;
      const ticked = deleted.ticks[id] === true;
      const on = sheetOfPage.get(clean(item.pageId));
      deleted.rows.push({ id, ticked, words: `${name}${on ? ` on ${drawingNumber(on.id)}` : ""}` });
      if (!ticked) continue;
    }
    const match = categoryMatch(document, item.library ?? {});
    let block = match?.by === "word" ? undefined : blockForItem(document, item);
    if (!block) {
      // The walk doesn't settle the Block by itself: the review shows the Category with the Block it starts on.
      const category = walkCategoryWords(item);
      const row: Unmatched = out.notInJob.get(category) ?? { category, tags: [], choices: choicesFor(document, match), total: 0 };
      out.notInJob.set(category, row);
      row.total += 1;
      const start = startBlock(document, item, row, match, picks, options, deleted.memory.record?.leftOut);
      if (!start.block) { row.tags.push(tag); continue; }
      block = start.block;
      row.blockId = block.id;
      row.block = block.name;
      if (start.auto) row.auto = true;
    }
    if (!suiteId) { notes.push(`${name} has no shared id, so it is left out. Send the walk again from Walkthru.`); continue; }
    const sheet = sheetOfPage.get(clean(item.pageId));
    const plan = sheet?.viewport.underlay;
    if (!sheet || !plan) { notes.push(`${name} is on ${clean(item.pageId) || "no page"}, which this import has no plan for, so it is left out.`); continue; }
    if (!isFraction(item.position)) { notes.push(`${name} has no spot on its page, so it is left out.`); continue; }
    const at = spotOn(clean(item.pageId), sheet, item.position)!;
    // A spot far off the plan (a damaged or hand-edited file) can't be dropped: leave just that Node out and say so in
    // the review. It used to stop the whole import with "Drop the Block in the Viewport" (#723).
    if (offCanvas(sheet, at.xIn, at.yIn)) { notes.push(`${name} is outside its plan, so Plot left it out.`); continue; }
    const asked = given ?? tag;
    const free = asked && !taken.has(asked.toLowerCase());
    if (free) taken.add(asked.toLowerCase());
    const wing = clean(item.wing);
    const location = clean(item.location);
    // A Device follows its Sheet's Wing; it keeps its own only when the walk says another.
    const ownWing = wing && wing !== clean(sheet.wing) ? wing : "";
    // The walk's own name for the Category goes back out as an alias. A Plot file hands on the one it holds.
    const walkName = walk.pkg.sourceApp === "walkthru" ? clean(item.library?.categoryName) : walk.pkg.sourceApp === "plot" ? clean(item.library?.aliases?.[0]) : "";
    const typicalId = typicals?.take(walkCategoryWords(item), block, labelOf(document, block));
    out.drops.push({
      sheetId: sheet.id,
      blockId: block.id,
      ...(typicalId ? { typicalId } : {}),
      xIn: at.xIn,
      yIn: at.yIn,
      ...(free ? { tag: asked } : {}),
      suiteId,
      ...(ownWing ? { wing: ownWing } : {}),
      ...(location ? { location } : {}),
      ...(walkName ? { walkCategory: walkName } : {}),
    });
    const page = pageOf.get(clean(item.pageId));
    const where = (key: "building" | "floor") => clean(item[key]) && clean(page?.[key]) && clean(item[key]) !== clean(page?.[key]) ? clean(item[key]) : "";
    for (const key of ["building", "floor"] as const) {
      if (where(key)) out.notes.push(`${name} says ${key} ${where(key)}, but its page says ${clean(page?.[key])}. Plot keeps the page's.`);
    }
    const { structured, newDescription } = surveyEvidence(item);
    const hasEvidence = Boolean(newDescription || structured.checklist || structured.checklistAnswers);
    if (hasEvidence || item.mediaIds?.length) {
      out.itemData.push({
        suiteId,
        attachments: (item.mediaIds ?? []).map(clean),
        ...(hasEvidence ? { evidence: structured, description: newDescription } : {}),
      });
    }
    out.list.push({ suiteId, asked, block: block.name, sheet: drawingNumber(sheet.id), category: clean(item.library?.categoryName) || NO_CATEGORY });
  }
  return out;
}
