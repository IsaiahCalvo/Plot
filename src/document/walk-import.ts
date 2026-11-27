import { strFromU8, unzipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { deviceSuiteId } from "./device.ts";
import { blockForItem } from "./field-changes.ts";
import { floorLabel, floorPlanTitle, isPlainFloor, LOWEST_FLOOR, parseFloor } from "./floor-label.ts";
import { applyAction, type PlotAction, type PlotDocument } from "./model.ts";
import { underlayToViewport } from "./scale.ts";
import { allSheets, drawingNumber, type Sheet } from "./sheet.ts";
import { encodeUnderlayBytes } from "./underlay.ts";
import { copyPageKeepingLayers } from "./pdf-plan-layers.ts";

/**
 * A walk from Walkthru brought into a Plot job (KAL-616). Walkthru writes the suite's `.kvjob` (docs/spec/kvjob-walk.md)
 * with `sourceApp: "walkthru"`: one PDF a walk page, and one item for each Node with a Category. Each page becomes a
 * plan Sheet with that PDF under it; each item becomes a Device at its spot, keeping its shared id, Tag, Wing and
 * Location.
 *
 * Plain rules only (SUITE-RULES): an item's Block is found by library id, else exact names (`blockForItem`), never a
 * guess. One Plot has no Block for is listed under "Not in this job" and left out. One whose shared id a Device in
 * the job already has is skipped ("already here"), so a second import adds nothing. A page Plot made a Sheet for
 * before is found again by `Sheet.suitePage`.
 */

type Fraction = { readonly x: number; readonly y: number };
type Source = { readonly app?: string; readonly nativeId?: string };
export type WalkPage = { readonly pageId?: string; readonly file?: string; readonly pageIndex?: number; readonly widthPt?: number; readonly heightPt?: number; readonly title?: string; readonly name?: string; readonly building?: string; readonly wing?: string; readonly floor?: string | number; readonly source?: Source };
export type WalkItem = { readonly suiteId?: string; readonly tag?: string; readonly library?: { readonly categoryEntryId?: string; readonly typeEntryId?: string; readonly categoryName?: string; readonly typeName?: string }; readonly pageId?: string; readonly position?: Fraction; readonly building?: string; readonly wing?: string; readonly floor?: string | number; readonly location?: string; readonly mediaIds?: readonly string[]; readonly source?: Source };
export type WalkPackage = { readonly format?: string; readonly version?: number; readonly sourceApp?: string; readonly job?: { readonly name?: string }; readonly pages?: readonly WalkPage[]; readonly items?: readonly WalkItem[]; readonly annotations?: readonly unknown[]; readonly media?: readonly unknown[]; readonly notes?: readonly unknown[] };
export type WalkFile = { readonly pkg: WalkPackage; readonly files: Readonly<Record<string, Uint8Array>> };

export type WalkPlan = {
  /** Each walk page and the Sheet it lands on; `isNew` false is a Sheet an earlier import made. */
  readonly pages: readonly { readonly page: string; readonly sheet: string; readonly title: string; readonly isNew: boolean }[];
  /** Discipline, detail, or diagram Sheets Plot adds automatically for the imported devices (e.g. G01, O01, C01, L01, D01). */
  readonly addedSheets?: readonly { readonly sheet: string; readonly title: string }[];
  readonly devices: readonly { readonly tag: string; readonly block: string; readonly sheet: string; readonly suiteId: string }[];
  readonly byBlock: readonly { readonly block: string; readonly count: number }[];
  /**
   * Each Category Plot can't match by itself (Walkthru has no Category Types, so a Category with several Blocks
   * needs one picked), with the Blocks the user may pick for it. Left out unless `blockId` names the one picked.
   */
  readonly notInJob: readonly WalkUnmatched[];
  /** Items whose shared id a Device in the job already has: skipped. */
  readonly alreadyHere: { readonly count: number; readonly tags: readonly string[] };
  readonly notes: readonly string[];
  /** The steps, as one undo step. */
  readonly actions: readonly PlotAction[];
};

export type WalkUnmatched = { readonly category: string; readonly count: number; readonly tags: readonly string[]; readonly choices: readonly { readonly blockId: string; readonly name: string }[]; readonly blockId?: string; readonly block?: string };
/** The Block the user picked for each unmatched Category, by its `category` words. */
export type WalkPicks = Readonly<Record<string, string>>;

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : typeof value === "number" && Number.isFinite(value) ? String(value) : "");
const isFraction = (p: unknown): p is Fraction => !!p && Number.isFinite((p as Fraction).x) && Number.isFinite((p as Fraction).y);

/** Read a Walkthru `.kvjob`: its package and its files. */
export function readWalkFile(bytes: Uint8Array): WalkFile {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new Error("This is not a job file. Pick a .kvjob file Walkthru made.");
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
  if (pkg.sourceApp !== "walkthru") {
    const from = pkg.sourceApp === "survey" ? "Survey" : pkg.sourceApp === "plot" ? "Plot" : "another app";
    throw new Error(`This job file comes from ${from}, not Walkthru.${pkg.sourceApp === "survey" ? " Use Import field changes for it." : ""}`);
  }
  return { pkg, files };
}

/** The key a Sheet keeps for the walk page it was made from. */
export function walkPageKey(page: WalkPage): string | undefined {
  const id = clean(page.source?.nativeId) || clean(page.pageId);
  return id ? `walkthru:${id}` : undefined;
}

/**
 * A spot Walkthru measured on the upright page (before its /Rotate turn, docs/spec/kvjob-walk.md), as a fraction
 * of the page as it shows, which is the frame Plot places the plan in. `turn` is the page's /Rotate, clockwise.
 */
export function shownSpot(p: Fraction, turn: number): Fraction {
  switch (turn) {
    case 90: return { x: 1 - p.y, y: p.x };
    case 180: return { x: 1 - p.x, y: 1 - p.y };
    case 270: return { x: p.y, y: 1 - p.x };
    default: return p;
  }
}

const quarterTurn = (angle: number): number => ((Math.round(angle / 90) * 90) % 360 + 360) % 360;

/** The page's /Rotate (0, 90, 180 or 270), or 0 when Plot can't read it. */
async function pageTurn(bytes: Uint8Array | undefined, index: number): Promise<number> {
  if (!bytes) return 0;
  try {
    const pdf = await PDFDocument.load(bytes, { updateMetadata: false, ignoreEncryption: true });
    return index >= 0 && index < pdf.getPageCount() ? quarterTurn(pdf.getPage(index).getRotation().angle) : 0;
  } catch {
    return 0;
  }
}

/** The page's PDF as one page of its own, with its size as it shows (after /Rotate, as pdf.js reads it). */
async function onePagePdf(bytes: Uint8Array, index: number): Promise<{ bytes: Uint8Array; width: number; height: number; turn: number } | string> {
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
  if (count > 1) {
    const alone = await PDFDocument.create();
    page = alone.addPage(copyPageKeepingLayers(pdf, alone, index));
    out = await alone.save();
  }
  const box = page.getCropBox();
  const turn = quarterTurn(page.getRotation().angle);
  const turned = turn % 180 === 90;
  return { bytes: out, width: turned ? box.height : box.width, height: turned ? box.width : box.height, turn };
}

const fileName = (page: WalkPage, label: string): string => {
  const base = clean(page.file).split("/").pop() ?? "";
  return /\.pdf$/i.test(base) ? base : `${label}.pdf`;
};

/**
 * What importing this walk would do to the job, and the steps that do it. Nothing is written: the steps go to the
 * job as one undo step (applySteps on the command line, applyBatchWithHistory on the desk).
 */
export async function planWalkImport(document: PlotDocument, walk: WalkFile, picks: WalkPicks = {}): Promise<WalkPlan> {
  const actions: PlotAction[] = [];
  // What Walkthru itself says about the file (a picture page, a drawing it couldn't read) comes first.
  const notes: string[] = (walk.pkg.notes ?? []).map(clean).filter(Boolean);
  const turns = new Map<string, number>();
  let work = document;
  const step = (action: PlotAction) => {
    work = applyAction({ document: work, action });
    actions.push(action);
  };
  const initialSheetIds = new Set(allSheets(document).map((sheet) => sheet.id));
  const planSheetIds = new Set<string>();
  const pages: { page: string; sheet: string; title: string; isNew: boolean }[] = [];
  const sheetOfPage = new Map<string, Sheet>();
  const belowGradeByBuilding = new Map<string, Map<number, string>>();
  for (const [index, page] of (walk.pkg.pages ?? []).entries()) {
    const label = clean(page.pageId) || `Page ${index + 1}`;
    const title = clean(page.title) || clean(page.name);
    const key = walkPageKey(page);
    const had = key ? allSheets(work).find((sheet) => sheet.suitePage === key) : undefined;
    const pageIndex = Number.isInteger(page.pageIndex) ? page.pageIndex! : 0;
    if (had) {
      sheetOfPage.set(clean(page.pageId), had);
      turns.set(clean(page.pageId), await pageTurn(walk.files[clean(page.file)], pageIndex));
      pages.push({ page: label, sheet: drawingNumber(had.id), title: had.name, isNew: false });
      continue;
    }
    const pdf = walk.files[clean(page.file)];
    const picture = /\.(heic|heif|webp|png|jpe?g|gif|tiff?)$/i.exec(clean(page.file))?.[1];
    const read = picture ? `it is a ${picture.toUpperCase()} picture, and Plot reads PDF pages only` : pdf ? await onePagePdf(pdf, pageIndex) : "the file has no PDF for it";
    if (typeof read === "string") { notes.push(`${label} is left out: ${read}.`); continue; }
    turns.set(clean(page.pageId), read.turn);
    const floorWords = clean(page.floor);
    let floor = floorWords ? parseFloor(floorWords) : null;
    let floorReassigned = false;
    if (floorWords && floor === null) {
      notes.push(`${label} says floor "${floorWords}", which Plot can't read, so its Sheet is floor 1. Change it with Sheet floor.`);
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
    const before = new Set(allSheets(work).map((sheet) => sheet.id));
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
    step({ type: "createSheet", section: "B", name: sheetName, buildingFloor: floor ?? 1 });
    const made = allSheets(work).find((sheet) => !before.has(sheet.id))!;
    planSheetIds.add(made.id);
    if (clean(page.building)) step({ type: "setSheetBuilding", sheetId: made.id, building: clean(page.building) });
    step({ type: "placeUnderlay", sheetId: made.id, fileName: fileName(page, label), mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(read.bytes), page: 1, pageCount: 1, sourceWidth: read.width, sourceHeight: read.height, measured: false });
    step({ type: "setSuiteFields", sheetId: made.id, ...(key ? { suitePage: key } : {}), ...(clean(page.wing) ? { wing: clean(page.wing) } : {}) });
    const sheet = allSheets(work).find((one) => one.id === made.id)!;
    sheetOfPage.set(clean(page.pageId), sheet);
    pages.push({ page: label, sheet: drawingNumber(sheet.id), title: sheet.name, isNew: true });
  }
  const placed = placeItems(document, walk, sheetOfPage, turns, picks, step, notes);
  const annotations = (walk.pkg.annotations ?? []).length;
  if (annotations) notes.push(`${annotations} Walkthru ${annotations === 1 ? "mark stays" : "marks stay"} in Walkthru: Plot doesn't bring marks in yet.`);
  const media = (walk.pkg.items ?? []).reduce((sum, item) => sum + (item.mediaIds?.length ?? 0), 0);
  if (media) notes.push(`${media} ${media === 1 ? "photo or note stays" : "photos and notes stay"} in Walkthru.`);
  // The Tags the job ends with: one taken or blank took Plot's next Tag.
  const devices = placed.list.map((one) => {
    const device = work.devices.find((d) => deviceSuiteId(d) === one.suiteId);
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
  const counts = new Map<string, number>();
  for (const one of devices) counts.set(one.block, (counts.get(one.block) ?? 0) + 1);
  return {
    pages,
    addedSheets,
    devices,
    byBlock: [...counts].map(([block, count]) => ({ block, count })),
    notInJob: [...placed.notInJob.values()].map((one) => ({ ...one, count: one.tags.length, tags: one.tags.filter(Boolean) })),
    alreadyHere: { count: placed.alreadyHere.length, tags: placed.alreadyHere.filter(Boolean) },
    notes: [...notes, ...placed.notes],
    actions,
  };
}

type Unmatched = { category: string; tags: string[]; choices: { blockId: string; name: string }[]; blockId?: string; block?: string };
type Placed = { list: { suiteId: string; asked: string; block: string; sheet: string }[]; notInJob: Map<string, Unmatched>; alreadyHere: string[]; notes: string[] };

/** The words an item's Category goes by in the review: "Cameras", or "Cameras, PTZ" with a Type. */
export const walkCategoryWords = (item: WalkItem): string => [clean(item.library?.categoryName), clean(item.library?.typeName)].filter(Boolean).join(", ") || "No Category";

/** The Blocks a user may pick for an item: its Category's, when Plot has that Category, else every Block in a Category. */
function choicesFor(document: PlotDocument, item: WalkItem): { blockId: string; name: string }[] {
  const id = clean(item.library?.categoryEntryId);
  const name = clean(item.library?.categoryName);
  const category = (id ? document.stencil.categories.find((one) => one.libraryEntryId === id) : undefined) ?? (name ? document.stencil.categories.find((one) => one.name.trim() === name) : undefined);
  const blocks = document.stencil.blocks.filter((block) => (category ? block.categoryId === category.id : !!block.categoryId));
  return blocks.map((block) => ({ blockId: block.id, name: block.name })).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Assign a unique shared id within this walk file. Walkthru's Duplicate page used to copy a Node with the
 * same `suiteId` and a new `nativeId` (#578): checking `alreadyHere` against earlier items in the same file
 * skipped the second item even in an empty job. Keeping the first id and giving a duplicate a deterministic
 * id preserves both items on their pages and still recognizes both as already here on a second import.
 */
function distinctWalkSuiteId(raw: string, item: WalkItem, used: Set<string>): string {
  if (!raw) return "";
  if (!used.has(raw)) {
    used.add(raw);
    return raw;
  }
  const hint = clean(item.source?.nativeId) || clean(item.pageId);
  let candidate = hint ? `${raw}:${hint}` : `${raw}:2`;
  let n = 2;
  while (used.has(candidate)) {
    n += 1;
    candidate = hint ? `${raw}:${hint}:${n}` : `${raw}:${n}`;
  }
  used.add(candidate);
  return candidate;
}

/** Each item as a dropDevice on its page's Sheet, then its Wing and Location. */
function placeItems(document: PlotDocument, walk: WalkFile, sheetOfPage: ReadonlyMap<string, Sheet>, turns: ReadonlyMap<string, number>, picks: WalkPicks, step: (action: PlotAction) => void, notes: string[]): Placed {
  const out: Placed = { list: [], notInJob: new Map(), alreadyHere: [], notes: [] };
  // The shared ids ALREADY in the job before this import, with the Tag each goes by here.
  const existing = new Map(document.devices.map((device) => [deviceSuiteId(device), device.name]));
  const usedInFile = new Set<string>();
  const taken = new Set(document.devices.map((device) => device.name.trim().toLowerCase()));
  const pageOf = new Map((walk.pkg.pages ?? []).map((page) => [clean(page.pageId), page]));
  for (const item of walk.pkg.items ?? []) {
    const tag = clean(item.tag);
    const suiteId = distinctWalkSuiteId(clean(item.suiteId), item, usedInFile);
    const name = tag || "A device";
    if (suiteId && existing.has(suiteId)) { out.alreadyHere.push(existing.get(suiteId) ?? tag); continue; }
    let block = blockForItem(document, item);
    if (!block) {
      // No plain match: the Block the user picked for this Category, else it is left out and listed.
      const category = walkCategoryWords(item);
      const row = out.notInJob.get(category) ?? { category, tags: [], choices: choicesFor(document, item) };
      out.notInJob.set(category, row);
      const picked = picks[category] ? row.choices.find((one) => one.blockId === picks[category]) : undefined;
      block = picked ? document.stencil.blocks.find((one) => one.id === picked.blockId) : undefined;
      if (!block) { row.tags.push(tag); continue; }
      row.blockId = block.id;
      row.block = block.name;
    }
    if (!suiteId) { notes.push(`${name} has no shared id, so it is left out. Send the walk again from Walkthru.`); continue; }
    const sheet = sheetOfPage.get(clean(item.pageId));
    const plan = sheet?.viewport.underlay;
    if (!sheet || !plan) { notes.push(`${name} is on ${clean(item.pageId) || "no page"}, which this import has no plan for, so it is left out.`); continue; }
    if (!isFraction(item.position)) { notes.push(`${name} has no spot on its page, so it is left out.`); continue; }
    const spot = shownSpot(item.position, turns.get(clean(item.pageId)) ?? 0);
    const at = underlayToViewport({ u: spot.x, v: spot.y }, plan.placement);
    const free = tag && !taken.has(tag.toLowerCase());
    step({ type: "dropDevice", sheetId: sheet.id, blockId: block.id, xIn: at.xIn, yIn: at.yIn, ...(free ? { tag } : {}), suiteId });
    if (free) taken.add(tag.toLowerCase());
    const wing = clean(item.wing);
    const location = clean(item.location);
    // A Device follows its Sheet's Wing; it keeps its own only when the walk says another.
    const ownWing = wing && wing !== clean(sheet.wing) ? wing : "";
    if (ownWing || location) step({ type: "setSuiteFields", suiteId, ...(ownWing ? { wing: ownWing } : {}), ...(location ? { location } : {}) });
    const page = pageOf.get(clean(item.pageId));
    const where = (key: "building" | "floor") => clean(item[key]) && clean(page?.[key]) && clean(item[key]) !== clean(page?.[key]) ? clean(item[key]) : "";
    for (const key of ["building", "floor"] as const) {
      if (where(key)) out.notes.push(`${name} says ${key} ${where(key)}, but its page says ${clean(page?.[key])}. Plot keeps the page's.`);
    }
    out.list.push({ suiteId, asked: tag, block: block.name, sheet: drawingNumber(sheet.id) });
  }
  return out;
}
