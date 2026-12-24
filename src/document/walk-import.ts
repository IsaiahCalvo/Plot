import { strFromU8 } from "fflate";
import { ArchiveLimitError, safeUnzip } from "./safe-unzip.ts";
import { PDFDocument, type PDFPage } from "pdf-lib";
import { deviceSuiteId, isJobMediaPath, type Block, type Category, type FieldEvidence, type JobAttachment } from "./device.ts";
import { blockForItem, categoryMatch, fieldMarkId, plainBlockOf, markupShape, surveyEvidence, type IncomingFieldEvidence, type KvjobMarkup } from "./field-changes.ts";
import { distinctWalkSuiteId, pageTurn, placedTurn, quarterTurn, shownSpot, walkPageKey } from "./walk-page.ts";
import { floorLabel, floorPlanTitle, isPlainFloor, LOWEST_FLOOR, parseFloor } from "./floor-label.ts";
import { blockWord } from "./block-words.ts";
import { applyActionsInOneSync, previewAction, type PlotAction, type PlotDocument } from "./model.ts";
import { underlayToViewport } from "./scale.ts";
import { pageFraction } from "./kvjob.ts";
import { ARCH_D_HEIGHT_IN, ARCH_D_WIDTH_IN } from "./pdf-write.ts";
import { allSheets, drawingNumber, offCanvas, TITLE_STRIP_DEPTH_IN, VIEWPORT_LEFT_IN, VIEWPORT_MARGIN_IN, type Sheet } from "./sheet.ts";
import { decodeUnderlayBytes, encodeUnderlayBytes, type Underlay } from "./underlay.ts";
import { imageMime, imageSize } from "./image-size.ts";
import { walkMemory, type WalkRecord } from "./walk-record.ts";
import { resentChanges, sentOf, type ResentItem, type WalkChange } from "./walk-resend.ts";
import { unmeasuredPlanSteps } from "./underlay-settle.ts";
import type { PlanMeasure } from "./underlay-display.ts";
import { copyPageKeepingLayers } from "./pdf-plan-layers.ts";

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
export type WalkPage = { readonly pageId?: string; readonly file?: string; readonly pageIndex?: number; readonly widthPt?: number; readonly heightPt?: number; readonly title?: string; readonly name?: string; readonly building?: string; readonly wing?: string; readonly floor?: string | number; readonly source?: Source;
  /** A Plot page's drawing on its printed page (kvjob.ts `KvjobPagePlan`): brought in without the title block round it. */
  readonly plan?: { readonly box?: { readonly x?: number; readonly y?: number; readonly width?: number; readonly height?: number }; readonly itemLayers?: readonly unknown[]; readonly markLayers?: readonly unknown[]; readonly notes?: { readonly layer?: unknown; readonly texts?: readonly unknown[] } } };
export type WalkItem = IncomingFieldEvidence & { readonly suiteId?: string; readonly tag?: string; readonly library?: { readonly categoryEntryId?: string; readonly typeEntryId?: string; readonly categoryName?: string; readonly typeName?: string; readonly aliases?: readonly unknown[] }; readonly pageId?: string; readonly position?: Fraction; readonly building?: string; readonly wing?: string; readonly floor?: string | number; readonly location?: string; readonly mediaIds?: readonly string[]; readonly source?: Source };
export type WalkMedia = {
  readonly mediaId?: string;
  readonly id?: string;
  readonly kind?: string;
  readonly file?: string;
  readonly capturedAt?: string;
  readonly caption?: string;
  readonly suiteId?: string;
  readonly source?: Source;
};
export type WalkPackage = { readonly format?: string; readonly version?: number; readonly sourceApp?: string; readonly exportedAt?: string; readonly job?: { readonly name?: string; readonly suiteJobId?: string }; readonly pages?: readonly WalkPage[]; readonly items?: readonly WalkItem[]; readonly annotations?: readonly unknown[]; readonly media?: readonly WalkMedia[]; readonly notes?: readonly unknown[] };
export type WalkFile = { readonly pkg: WalkPackage; readonly files: Readonly<Record<string, Uint8Array>> };

export type WalkPlan = {
  /** Each walk page and the Sheet it lands on; `isNew` false is a Sheet an earlier import made. */
  readonly pages: readonly { readonly page: string; readonly sheet: string; readonly title: string; readonly isNew: boolean }[];
  /** Discipline, detail, or diagram Sheets Plot adds automatically for the imported devices (e.g. G01, O01, C01, L01, D01). */
  readonly addedSheets?: readonly { readonly sheet: string; readonly title: string }[];
  readonly devices: readonly { readonly tag: string; readonly block: string; readonly sheet: string; readonly suiteId: string }[];
  readonly byBlock: readonly { readonly block: string; readonly count: number }[];
  /** Each of those Blocks as the Blocks panel names it. */
  readonly labels?: Readonly<Record<string, string>>;
  /**
   * Each Category with a Block to pick (Walkthru has no Category Types, so a Category may have several Blocks), with
   * the Blocks the user may pick for it. `blockId` is the one it comes in as; a Category without it is left out.
   */
  readonly notInJob: readonly WalkUnmatched[];
  /** Items whose shared id a Device in the job already has: skipped. */
  readonly alreadyHere: { readonly count: number; readonly tags: readonly string[] };
  /** What a walk sent again changed on devices it brought before, each with a tick. The ticked ones are in `actions`. */
  readonly changes?: readonly WalkChange[];
  /** What the designer deleted here and the walk still has. Ticked, it comes back. */
  readonly deletedHere?: readonly { readonly id: string; readonly words: string; readonly ticked: boolean }[];
  /** What the walk no longer has and this job does, in words. It stays. */
  readonly gone?: readonly string[];
  readonly notes: readonly string[];
  /** The steps, as one undo step. */
  readonly actions: readonly PlotAction[];
  /** The settled preview document after `actions`, so callers don't replay `actions` just to inspect unmeasured underlays. */
  readonly after?: PlotDocument;
};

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
  /** The rows ticked or unticked in this review, by the id of a `changes` or `deletedHere` row. */
  readonly ticks?: Readonly<Record<string, boolean>>;
};

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : typeof value === "number" && Number.isFinite(value) ? String(value) : "");
const isFraction = (p: unknown): p is Fraction => !!p && Number.isFinite((p as Fraction).x) && Number.isFinite((p as Fraction).y);

/** Read a Plot or Walkthru job file. A suite transfer can require a specific source. */
export function readWalkFile(bytes: Uint8Array, sourceApp?: "walkthru" | "survey" | "plot" | "any"): WalkFile {
  let files: Record<string, Uint8Array>;
  try {
    files = safeUnzip(bytes);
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
    : sourceApp ? pkg.sourceApp === sourceApp : pkg.sourceApp === "walkthru" || pkg.sourceApp === "plot";
  if (!expected) {
    const from = pkg.sourceApp === "survey" ? "Survey" : pkg.sourceApp === "plot" ? "Plot" : "another app";
    const detail = sourceApp
      ? "Its source app does not match the selected import."
      : "Import job file supports Plot and Walkthru files.";
    throw new Error(`This job file comes from ${from}. ${detail}${pkg.sourceApp === "survey" ? " Use Import field changes for it." : ""}`);
  }
  // An empty entry in a damaged list says nothing: skip it, rather than stop the whole import on it.
  const real = <T>(list: readonly T[] | undefined): readonly T[] => (Array.isArray(list) ? list.filter((one) => one !== null && typeof one === "object") : []);
  return { pkg: { ...pkg, pages: real(pkg.pages), items: real(pkg.items) }, files };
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

/** A spot on the whole printed page, as a spot on the drawing cut out of it. */
const spotInBox = (p: Fraction, box: Box | undefined): Fraction => (box ? { x: (p.x - box.x) / box.width, y: (p.y - box.y) / box.height } : p);

/** The page's PDF as one page of its own, with its size as it shows (after /Rotate, as pdf.js reads it). With `cut`, only that part of the page shows. */
async function onePagePdf(bytes: Uint8Array, index: number, cut?: Box): Promise<{ bytes: Uint8Array; width: number; height: number; turn: number } | string> {
  let pdf: PDFDocument;
  try {
    pdf = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true });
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
  const box = page.getCropBox();
  const turn = quarterTurn(page.getRotation().angle);
  const turned = turn % 180 === 90;
  return { bytes: out, width: turned ? box.height : box.width, height: turned ? box.width : box.height, turn };
}

/** Show only this part of the page: a reader, the desk and the issued set all keep to a page's crop box. */
function cutPage(page: PDFPage, cut: Box): void {
  const whole = page.getCropBox();
  page.setCropBox(whole.x + cut.x * whole.width, whole.y + (1 - cut.y - cut.height) * whole.height, cut.width * whole.width, cut.height * whole.height);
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

/** A Plot page's title without its old drawing number: "B01 First Floor Plan" is "First Floor Plan" on its new Page. */
function pageTitle(page: WalkPage, app: string | undefined): string {
  const title = clean(page.title) || clean(page.name);
  const number = clean(page.pageId);
  return app === "plot" && number && title.startsWith(`${number} `) ? title.slice(number.length + 1).trim() : title;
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

/**
 * What importing this walk would do to the job, and the steps that do it. Nothing is written: the steps go to the
 * job as one undo step (applySteps on the command line, applyBatchWithHistory on the desk).
 */
export async function planWalkImport(document: PlotDocument, walk: WalkFile, picks: WalkPicks = {}, options: WalkOptions = {}): Promise<WalkPlan> {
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
  const bring = pagesToBring(walk, notes);
  // What this walk sent before, when it is Walkthru's and this job has had it.
  const fromWalkthru = walk.pkg.sourceApp === "walkthru";
  const walkId = clean(walk.pkg.job?.suiteJobId);
  const memory: Memory = fromWalkthru ? walkMemory(document, walkId) : { record: undefined, pages: new Map(), devices: new Map() };
  const ticks = options.ticks ?? {};
  const keyOfPage = new Map<string, string>();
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
  for (const [index, page] of bring.entries()) {
    const label = shownPageLabel(page, index);
    const title = pageTitle(page, walk.pkg.sourceApp);
    const box = planBox(page, walk.pkg.sourceApp);
    const app = walk.pkg.sourceApp === "plot" ? `plot:${clean(walk.pkg.job?.suiteJobId)}` : walk.pkg.sourceApp;
    const key = walkPageKey(page, app);
    const had = key ? allSheets(draft).find((sheet) => sheet.suitePage === key) : undefined;
    if (key && fromWalkthru) keyOfPage.set(clean(page.pageId), key);
    if (key && !had && memory.pages.has(key)) {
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
    // Keep descriptive walk floor words (like "Level 1", "First Floor", "Basement", "Cellar",
    // or unparsed labels) on the Sheet name even when the page already carries a walk title (#530).
    const floorCode = floor !== null ? floorLabel(floor) : "";
    const keepFloorWords = Boolean(
      floorWords &&
      (floor === null || floorWords.toLowerCase() !== floorCode.toLowerCase()) &&
      (!title || !title.toLowerCase().includes(floorWords.toLowerCase())),
    );
    const sheetName = title
      ? (keepFloorWords ? `${title} — ${floorWords}` : title)
      : fallbackTitle;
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
    pageStep({ type: "placeUnderlay", sheetId: made.id, fileName: fileName(page, clean(page.pageId) || `Page ${index + 1}`), mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(read.bytes), page: 1, pageCount: 1, sourceWidth: read.width, sourceHeight: read.height, measured: false });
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
    const sheet = allSheets(draft).find((one) => one.id === made.id)!;
    sheetOfPage.set(clean(page.pageId), sheet);
    pages.push({ page: label, sheet: drawingNumber(sheet.id), title: sheet.name, isNew: true });
  }
  // The devices this job has already: what the walk changed on them since it last came.
  const used = new Set<string>();
  const sentNow: ResentItem[] = fromWalkthru ? (walk.pkg.items ?? []).map((item) => ({ suiteId: distinctWalkSuiteId(clean(item.suiteId), item, used), item, page: keyOfPage.get(clean(item.pageId)) })).filter((one) => one.suiteId) : [];
  const older = Boolean(memory.record?.sentAt && clean(walk.pkg.exportedAt) && clean(walk.pkg.exportedAt) < memory.record.sentAt);
  if (older) notes.push("This file is older than the last one this job took from the walk.");
  const resent = resentChanges({ document: draft, pkg: walk.pkg as Parameters<typeof resentChanges>[0]["pkg"], items: sentNow, turns, sent: memory.devices, ticks, older });
  actions.push(...resent.actions);
  const deleted: Deleted = { memory, ticks, left: new Set([...deletedPages.keys()].filter((id) => !broughtBack.has(id))), back: broughtBack, rows: [] };
  const placed = placeItems(resent.document, walk, sheetOfPage, { turns, boxes }, picks, notes, options, deleted);
  if (placed.drops.length > 0) {
    // Batch all device drops into one dropDevice action so syncStep runs once instead of once per device (#672).
    const [first, ...more] = placed.drops;
    actions.push({ type: "dropDevice", ...first!, ...(more.length ? { more } : {}) });
  }
  const marks = new Map<string, NonNullable<ReturnType<typeof markupShape>>[]>();
  const marksLeftOut = new Set<string>();
  const survey = walk.pkg.sourceApp === "survey";
  const surveyPins = survey ? (walk.pkg.items ?? []).flatMap((item) => {
    const id = clean(item.suiteId);
    if (!id || !isFraction(item.position) || placed.list.some((entry) => entry.suiteId === id) ||
        draft.devices.some((device) => deviceSuiteId(device) === id)) return [];
    return [{ kind: "pin", id: `survey-marker:${id}`, pageId: item.pageId, position: item.position,
      label: clean(item.tag) || "Survey marker" }];
  }) : [];
  for (const raw of [...walk.pkg.annotations ?? [], ...surveyPins]) {
    const block = walk.pkg.sourceApp === "plot" ? raw as { tag?: string; typeName?: string; shape?: string } | null : null;
    if (block && !block.shape && clean(block.typeName)) {
      notes.push(`${clean(block.tag) || clean(block.typeName)} is a Block with no Category, so it stays in the plan's picture.`);
      continue;
    }
    const mark = walkMarkup(raw);
    if (mark && deleted.left.has(mark.pageId)) continue;
    const sheet = mark && sheetOfPage.get(mark.pageId);
    const plan = sheet && sheet.viewport.underlay;
    const shape = mark && sheet && plan && markupShape(sheet, {}, mark, fieldMarkId(mark), (point) => {
      const spot = spotInBox(shownSpot(point, turns.get(mark.pageId) ?? 0), boxes.get(mark.pageId));
      return underlayToViewport({ u: spot.x, v: spot.y }, plan.placement);
    });
    if (!sheet || !shape) {
      if (mark) marksLeftOut.add(mark.pageId);
      notes.push(`A ${survey ? "Survey" : walk.pkg.sourceApp === "plot" ? "Plot" : "Walkthru"} mark has no supported shape or page, so Plot left it out.`);
      continue;
    }
    const existing = marks.get(sheet.id) ?? [];
    if (sheet.shapes.some((entry) => entry.id === shape.id) || existing.some((entry) => entry.id === shape.id)) continue;
    marks.set(sheet.id, [...existing, shape]);
  }
  for (const [sheetId, shapes] of marks) actions.push({ type: "addFieldMarks", sheetId, shapes });
  const attachments = collectMedia(walk, notes);
  for (const { suiteId, attachments: entries, evidence, description } of placed.itemData) {
    const found = entries.flatMap((id) => attachments.get(id) ?? []);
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
    else if (tag !== one.asked) notes.push(`${one.asked} is taken in this job, so that ${one.block} is ${tag}.`);
    return { tag, block: one.block, sheet: one.sheet, suiteId: one.suiteId };
  });
  // Discipline, detail, and diagram Sheets Plot creates as side effects of dropping those devices (e.g. C01, D01, G01, L01, O01).
  const addedSheets = allSheets(work)
    .filter((sheet) => !initialSheetIds.has(sheet.id) && !planSheetIds.has(sheet.id))
    .map((sheet) => ({
      sheet: drawingNumber(sheet.id),
      title: sheet.titleBlock.drawingTitle || sheet.name || "",
    }));
  const gone = fromWalkthru ? goneFromWalk(document, memory.record, new Set(sentNow.map((one) => one.suiteId)), new Set(keyOfPage.values())) : [];
  const notInJob = [...placed.notInJob.values()].map((one) => ({ ...one, count: one.tags.length, tags: one.tags.filter(Boolean) }));
  if (fromWalkthru && walkId && actions.length > 0) {
    const landedNow = new Map(devices.map((one) => [one.suiteId, one.tag]));
    const tagHere = ({ suiteId, item }: ResentItem): string | undefined => {
      const was = memory.devices.get(suiteId);
      return landedNow.get(suiteId) ?? (was && clean(item.tag) === (was.tag ?? "") ? was.tagHere : undefined);
    };
    const titles = new Map(allSheets(work).flatMap((sheet) => (sheet.suitePage ? [[sheet.suitePage, sheet.name] as const] : [])));
    const record: WalkRecord = {
      id: walkId,
      ...(older ? { sentAt: memory.record!.sentAt } : clean(walk.pkg.exportedAt) ? { sentAt: clean(walk.pkg.exportedAt) } : {}),
      pages: Object.fromEntries([...keyOfPage.values()].flatMap((key) => (titles.has(key) ? [[key, titles.get(key)!]] : []))),
      devices: Object.fromEntries(sentNow.filter((one) => deviceBySuite.has(one.suiteId)).map((one) => [one.suiteId, sentOf(one, tagHere(one))])),
      leftOut: [...new Set([...notInJob.filter((one) => !one.blockId && one.count > 0).map((one) => one.category), ...(memory.record?.leftOut ?? []).filter((name) => !notInJob.some((one) => one.category === name))])],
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
    notInJob,
    labels: Object.fromEntries(document.stencil.blocks.filter((block) => counts.has(block.name)).map((block) => [block.name, labelOf(document, block)])),
    alreadyHere: { count: placed.alreadyHere.length, tags: placed.alreadyHere.filter(Boolean) },
    ...(resent.changes.length ? { changes: resent.changes } : {}),
    ...(deletedPages.size || deleted.rows.length ? { deletedHere: [...[...deletedPages.values()].map((one) => ({ ...one, ticked: ticks[one.id] === true })), ...deleted.rows] } : {}),
    ...(gone.length ? { gone } : {}),
    notes: [...notes, ...placed.notes],
    actions,
    after: work,
  };
}

/** The pages and devices a walk brought here before and no longer has. They stay: the designer decides. */
function goneFromWalk(document: PlotDocument, record: WalkRecord | undefined, items: ReadonlySet<string>, pages: ReadonlySet<string>): string[] {
  if (!record) return [];
  const sheets = allSheets(document).filter((sheet) => sheet.suitePage && Object.hasOwn(record.pages, sheet.suitePage) && !pages.has(sheet.suitePage));
  const devices = document.devices.filter((device) => Object.hasOwn(record.devices, deviceSuiteId(device)) && !items.has(deviceSuiteId(device)));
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
function walkMarkup(raw: unknown): KvjobMarkup | undefined {
  if (!raw || typeof raw !== "object") return;
  const mark = raw as Partial<KvjobMarkup> & { position?: Fraction; source?: Source; label?: string; type?: string };
  const kind = mark.shape ?? mark.type ?? mark.kind;
  const point = mark.points?.[0] ?? mark.position;
  const id = clean(mark.id) || clean(mark.source?.nativeId) || undefined;
  const pageId = clean(mark.pageId);
  if (kind === "callout" && (mark.points?.length ?? 0) >= 2) {
    return { kind: "markup", shape: "callout", id, pageId, points: mark.points!, text: clean(mark.text) || clean(mark.label), color: mark.color };
  }
  if (kind === "pin" || kind === "note" || kind === "callout") {
    return { kind: "markup", shape: "text", id, pageId, points: point ? [point] : [], text: clean(mark.text) || clean(mark.label) || (kind === "pin" ? "Pin" : ""), color: mark.color };
  }
  return { ...mark, kind: "markup", shape: kind as KvjobMarkup["shape"], id, pageId, points: mark.points ?? (point ? [point] : []) };
}

/**
 * The first JPEG or PNG among a Node's media, for the Device's Photo field. It came in kept on the
 * Device and went back out to Survey, but the Photo field said "Add photo" (#810). Its caption is the
 * photo's note.
 */
function walkPhoto(found: readonly JobAttachment[]): { mimeType: string; bytesBase64: string; widthPx: number; heightPx: number; source: string; note: string } | null {
  for (const entry of found) {
    if (!entry.bytesBase64 || /^(video|audio)/i.test(entry.kind ?? "")) continue;
    // The header is near the front: a JPEG's size sits after its EXIF block, which is under 64 KB.
    // 96,000 is a multiple of 4, so the cut lands on a whole base64 group.
    let head: Uint8Array;
    try { head = decodeUnderlayBytes(entry.bytesBase64.slice(0, 96_000)); } catch { continue; }
    const mimeType = imageMime(head);
    let size = mimeType ? imageSize(head) : null;
    // A JPEG with a big ICC profile or XMP block puts its size past the cut: read the whole file then.
    if (mimeType && !size && entry.bytesBase64.length > 96_000) {
      try { size = imageSize(decodeUnderlayBytes(entry.bytesBase64)); } catch { size = null; }
    }
    if (!mimeType || !size || size.width <= 0 || size.height <= 0) continue;
    return { mimeType, bytesBase64: entry.bytesBase64, widthPx: size.width, heightPx: size.height, source: entry.file ?? "", note: (entry.caption ?? "").trim() };
  }
  return null;
}

function collectMedia(walk: WalkFile, notes: string[]): Map<string, JobAttachment> {
  const attachments = new Map<string, JobAttachment>();
  const records = (walk.pkg.media ?? []).filter((rec): rec is WalkMedia => Boolean(rec && typeof rec === "object"));
  const recordById = new Map<string, WalkMedia>();
  for (const rec of records) {
    const id = clean(rec.mediaId) || clean(rec.id);
    if (id && !recordById.has(id)) recordById.set(id, rec);
  }
  const referencedBy = new Map<string, string[]>();
  for (const item of walk.pkg.items ?? []) {
    const who = clean(item.tag) || clean(item.suiteId) || "a device";
    for (const rawId of item.mediaIds ?? []) {
      const id = clean(rawId);
      if (!id) continue;
      const list = referencedBy.get(id);
      if (list) list.push(who);
      else referencedBy.set(id, [who]);
    }
  }
  const hasFile = (filePath: string): boolean => Object.prototype.hasOwnProperty.call(walk.files, filePath);

  const missingFiles: string[] = [];
  const missingRecords: string[] = [];
  const orphanRecords: string[] = [];
  for (const [id, owners] of referencedBy) {
    const rec = recordById.get(id);
    if (!rec) {
      missingRecords.push(`${id} (${owners[0]})`);
      continue;
    }
    const filePath = rec.file;
    if (filePath !== undefined && !isJobMediaPath(filePath)) {
      notes.push(`Media ${id} has an unsafe file path, so Plot left it out.`);
      continue;
    }
    if (filePath && !hasFile(filePath)) {
      missingFiles.push(`${filePath} (${owners[0]})`);
      continue;
    }
    const bytes = filePath ? walk.files[filePath] : undefined;
    if (bytes?.length === 0) {
      notes.push(`${filePath} is empty, so Plot left it out.`);
      continue;
    }
    attachments.set(id, {
      mediaId: id, kind: rec.kind, capturedAt: rec.capturedAt, caption: rec.caption, source: rec.source,
      ...(filePath && bytes ? { file: filePath, bytesBase64: encodeUnderlayBytes(bytes) } : {}),
    });
  }
  for (const rec of records) {
    const id = clean(rec.mediaId) || clean(rec.id);
    if (id && referencedBy.has(id)) continue;
    const filePath = clean(rec.file);
    const label = id && filePath ? `${id} (${filePath})` : id || filePath || "unnamed media";
    orphanRecords.push(label);
    if (rec.file !== undefined && !isJobMediaPath(rec.file)) {
      notes.push(`Media ${id || "record"} has an unsafe file path, so Plot left it out.`);
    } else if (filePath && !hasFile(filePath)) {
      missingFiles.push(`${filePath} (${id || "orphan"})`);
    }
  }
  if (missingFiles.length > 0) {
    notes.push(`${missingFiles.length} ${missingFiles.length === 1 ? "media file is" : "media files are"} missing from this archive: ${missingFiles.join(", ")}.`);
  }
  if (missingRecords.length > 0) {
    notes.push(`${missingRecords.length} ${missingRecords.length === 1 ? "media reference has" : "media references have"} no media record in this archive: ${missingRecords.join(", ")}.`);
  }
  if (orphanRecords.length > 0) {
    notes.push(`${orphanRecords.length} orphan ${orphanRecords.length === 1 ? "media record is" : "media records are"} not linked to any item: ${orphanRecords.join(", ")}.`);
  }
  return attachments;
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
};
type Memory = ReturnType<typeof walkMemory>;
/** What the designer deleted here: pages left out whole (`left`) or ticked back in (`back`), and the row for each device. */
type Deleted = { readonly memory: Memory; readonly ticks: Readonly<Record<string, boolean>>; readonly left: ReadonlySet<string>; readonly back: ReadonlySet<string>; readonly rows: { id: string; words: string; ticked: boolean }[] };
type Unmatched = { category: string; tags: string[]; choices: WalkChoice[]; blockId?: string; block?: string; total: number; auto?: boolean };
type Placed = { itemData: { suiteId: string; attachments: readonly string[]; evidence?: FieldEvidence; description?: string }[]; list: { suiteId: string; asked: string; block: string; sheet: string }[]; drops: WalkDrop[]; notInJob: Map<string, Unmatched>; alreadyHere: string[]; notes: string[] };

const many = (n: number, name: string): string => {
  if (n === 1) return /(ch|sh|x|ss)es$/i.test(name) ? name.slice(0, -2) : /[^s]s$/i.test(name) ? name.slice(0, -1) : name;
  return /s$/i.test(name) ? name : /(ch|sh|x)$/i.test(name) ? `${name}es` : `${name}s`;
};

/** What a walk's import leaves out, in words: "5 Network drops", "2 Doors and 1 device with no Category". Empty when nothing is. */
export function leftOutWords(plan: Pick<WalkPlan, "notInJob">): string {
  const parts = plan.notInJob.filter((one) => !one.blockId && one.count > 0).map((one) => {
    if (one.category === NO_CATEGORY) return `${one.count} ${many(one.count, "device")} with no Category`;
    const [name = "", ...type] = one.category.split(", ");
    return `${one.count} ${many(one.count, name)}${type.length ? ` (${type.join(", ")})` : ""}`;
  });
  return parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0] ?? "";
}

/** The sentence on what was left out, for the message after an import. */
export function leftOutSentence(plan: Pick<WalkPlan, "notInJob">): string {
  const words = leftOutWords(plan);
  const count = plan.notInJob.reduce((sum, one) => sum + (one.blockId ? 0 : one.count), 0);
  return words ? ` ${words} ${count === 1 ? "was" : "were"} left out.` : "";
}

/** What an import changed on devices the job had, for the message after: " 3 changes from the walk." */
export function changedSentence(plan: Pick<WalkPlan, "changes">): string {
  const n = (plan.changes ?? []).filter((one) => one.ticked).length;
  return n ? ` ${n} ${n === 1 ? "change" : "changes"} from the walk made.` : "";
}

/** The same for a new job: how many devices came in, then what was left out. */
export function addedSentence(plan: Pick<WalkPlan, "notInJob" | "devices">): string {
  const n = plan.devices.length;
  return `${n ? ` ${n} ${many(n, "device")} added.` : ""}${leftOutSentence(plan)}`;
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
  const block = offered(options.remembered?.[row.category]) ?? blockForItem(document, item) ?? (match ? plainBlockOf(document, match.category) : undefined);
  return { block: block ?? null, auto: Boolean(block) };
}

/** Collect each item as a batched dropDevice entry with its Wing and Location. */
function placeItems(document: PlotDocument, walk: WalkFile, sheetOfPage: ReadonlyMap<string, Sheet>, frames: { readonly turns: ReadonlyMap<string, number>; readonly boxes: ReadonlyMap<string, Box> }, picks: WalkPicks, notes: string[], options: WalkOptions, deleted: Deleted): Placed {
  const out: Placed = { itemData: [], list: [], drops: [], notInJob: new Map(), alreadyHere: [], notes: [] };
  // The shared ids ALREADY in the job before this import, with the Tag each goes by here.
  const existing = new Map(document.devices.map((device) => [deviceSuiteId(device), device.name]));
  const usedInFile = new Set<string>();
  const taken = new Set(document.devices.map((device) => device.name.trim().toLowerCase()));
  const pageOf = new Map((walk.pkg.pages ?? []).map((page) => [clean(page.pageId), page]));
  for (const item of walk.pkg.items ?? []) {
    const tag = clean(item.tag);
    const suiteId = distinctWalkSuiteId(clean(item.suiteId), item, usedInFile);
    const name = tag || "A device";
    if (suiteId && existing.has(suiteId)) {
      out.alreadyHere.push(existing.get(suiteId) ?? tag);
      if (item.mediaIds?.length) {
        const device = document.devices.find((one) => deviceSuiteId(one) === suiteId);
        const kept = new Set(device?.jobAttachments?.map((entry) => entry.mediaId));
        const missing = item.mediaIds.map(clean).filter((id) => !kept.has(id));
        if (missing.length) out.itemData.push({ suiteId, attachments: missing });
      }
      continue;
    }
    if (deleted.left.has(clean(item.pageId))) continue;
    if (suiteId && deleted.memory.devices.has(suiteId) && !deleted.back.has(clean(item.pageId))) {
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
    const spot = spotInBox(shownSpot(item.position, frames.turns.get(clean(item.pageId)) ?? 0), frames.boxes.get(clean(item.pageId)));
    const at = underlayToViewport({ u: spot.x, v: spot.y }, plan.placement);
    // A spot far off the plan (a damaged or hand-edited file) can't be dropped: leave just that Node out and say so in
    // the review. It used to stop the whole import with "Drop the Block in the Viewport" (#723).
    if (offCanvas(sheet, at.xIn, at.yIn)) { notes.push(`${name} is outside its plan, so Plot left it out.`); continue; }
    const free = tag && !taken.has(tag.toLowerCase());
    if (free) taken.add(tag.toLowerCase());
    const wing = clean(item.wing);
    const location = clean(item.location);
    // A Device follows its Sheet's Wing; it keeps its own only when the walk says another.
    const ownWing = wing && wing !== clean(sheet.wing) ? wing : "";
    // The walk's own name for the Category goes back out as an alias. A Plot file hands on the one it holds.
    const walkName = walk.pkg.sourceApp === "walkthru" ? clean(item.library?.categoryName) : walk.pkg.sourceApp === "plot" ? clean(item.library?.aliases?.[0]) : "";
    out.drops.push({
      sheetId: sheet.id,
      blockId: block.id,
      xIn: at.xIn,
      yIn: at.yIn,
      ...(free ? { tag } : {}),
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
    out.list.push({ suiteId, asked: tag, block: block.name, sheet: drawingNumber(sheet.id) });
  }
  return out;
}
