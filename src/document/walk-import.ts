import { strFromU8, unzipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { deviceSuiteId } from "./device.ts";
import { blockForItem } from "./field-changes.ts";
import { floorPlanTitle, parseFloor } from "./floor-label.ts";
import { applyAction, type PlotAction, type PlotDocument } from "./model.ts";
import { underlayToViewport } from "./scale.ts";
import { allSheets, drawingNumber, type Sheet } from "./sheet.ts";
import { encodeUnderlayBytes } from "./underlay.ts";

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
export type WalkPackage = { readonly format?: string; readonly version?: number; readonly sourceApp?: string; readonly job?: { readonly name?: string }; readonly pages?: readonly WalkPage[]; readonly items?: readonly WalkItem[]; readonly annotations?: readonly unknown[]; readonly media?: readonly unknown[] };
export type WalkFile = { readonly pkg: WalkPackage; readonly files: Readonly<Record<string, Uint8Array>> };

export type WalkPlan = {
  /** Each walk page and the Sheet it lands on; `isNew` false is a Sheet an earlier import made. */
  readonly pages: readonly { readonly page: string; readonly sheet: string; readonly title: string; readonly isNew: boolean }[];
  readonly devices: readonly { readonly tag: string; readonly block: string; readonly sheet: string; readonly suiteId: string }[];
  readonly byBlock: readonly { readonly block: string; readonly count: number }[];
  /** Items whose Category Plot can't match: not placed. */
  readonly notInJob: readonly { readonly category: string; readonly count: number; readonly tags: readonly string[] }[];
  /** Items whose shared id a Device in the job already has: skipped. */
  readonly alreadyHere: { readonly count: number; readonly tags: readonly string[] };
  readonly notes: readonly string[];
  /** The steps, as one undo step. */
  readonly actions: readonly PlotAction[];
};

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

/** The page's PDF as one page of its own, with its size as it shows (after /Rotate, as pdf.js reads it). */
async function onePagePdf(bytes: Uint8Array, index: number): Promise<{ bytes: Uint8Array; width: number; height: number } | string> {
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
    const [copied] = await alone.copyPages(pdf, [index]);
    page = alone.addPage(copied!);
    out = await alone.save();
  }
  const box = page.getCropBox();
  const turned = Math.abs(page.getRotation().angle) % 180 === 90;
  return { bytes: out, width: turned ? box.height : box.width, height: turned ? box.width : box.height };
}

const fileName = (page: WalkPage, label: string): string => {
  const base = clean(page.file).split("/").pop() ?? "";
  return /\.pdf$/i.test(base) ? base : `${label}.pdf`;
};

/**
 * What importing this walk would do to the job, and the steps that do it. Nothing is written: the steps go to the
 * job as one undo step (applySteps on the command line, applyBatchWithHistory on the desk).
 */
export async function planWalkImport(document: PlotDocument, walk: WalkFile): Promise<WalkPlan> {
  const actions: PlotAction[] = [];
  const notes: string[] = [];
  let work = document;
  const step = (action: PlotAction) => {
    work = applyAction({ document: work, action });
    actions.push(action);
  };
  const pages: { page: string; sheet: string; title: string; isNew: boolean }[] = [];
  const sheetOfPage = new Map<string, Sheet>();
  for (const [index, page] of (walk.pkg.pages ?? []).entries()) {
    const label = clean(page.pageId) || `Page ${index + 1}`;
    const title = clean(page.title) || clean(page.name);
    const key = walkPageKey(page);
    const had = key ? allSheets(work).find((sheet) => sheet.suitePage === key) : undefined;
    if (had) {
      sheetOfPage.set(clean(page.pageId), had);
      pages.push({ page: label, sheet: drawingNumber(had.id), title: had.name, isNew: false });
      continue;
    }
    const pdf = walk.files[clean(page.file)];
    const read = pdf ? await onePagePdf(pdf, Number.isInteger(page.pageIndex) ? page.pageIndex! : 0) : "the file has no PDF for it";
    if (typeof read === "string") { notes.push(`${label} is left out: ${read}.`); continue; }
    const floorWords = clean(page.floor);
    const floor = floorWords ? parseFloor(floorWords) : null;
    if (floorWords && floor === null) notes.push(`${label} says floor "${floorWords}", which Plot can't read, so its Sheet is floor 1. Change it with Sheet floor.`);
    const before = new Set(allSheets(work).map((sheet) => sheet.id));
    // No title: the floor's plan title, "Second Floor Plan", as a new floor plan Sheet takes.
    step({ type: "createSheet", section: "B", name: title || floorPlanTitle(floor ?? 1), buildingFloor: floor ?? 1 });
    const made = allSheets(work).find((sheet) => !before.has(sheet.id))!;
    if (clean(page.building)) step({ type: "setSheetBuilding", sheetId: made.id, building: clean(page.building) });
    step({ type: "placeUnderlay", sheetId: made.id, fileName: fileName(page, label), mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(read.bytes), page: 1, pageCount: 1, sourceWidth: read.width, sourceHeight: read.height });
    step({ type: "setSuiteFields", sheetId: made.id, ...(key ? { suitePage: key } : {}), ...(clean(page.wing) ? { wing: clean(page.wing) } : {}) });
    const sheet = allSheets(work).find((one) => one.id === made.id)!;
    sheetOfPage.set(clean(page.pageId), sheet);
    pages.push({ page: label, sheet: drawingNumber(sheet.id), title: sheet.name, isNew: true });
  }
  const placed = placeItems(document, walk, sheetOfPage, step, notes);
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
  const counts = new Map<string, number>();
  for (const one of devices) counts.set(one.block, (counts.get(one.block) ?? 0) + 1);
  return {
    pages,
    devices,
    byBlock: [...counts].map(([block, count]) => ({ block, count })),
    notInJob: [...placed.notInJob].map(([category, tags]) => ({ category, count: tags.length, tags: tags.filter(Boolean) })),
    alreadyHere: { count: placed.alreadyHere.length, tags: placed.alreadyHere.filter(Boolean) },
    notes: [...notes, ...placed.notes],
    actions,
  };
}

type Placed = { list: { suiteId: string; asked: string; block: string; sheet: string }[]; notInJob: Map<string, string[]>; alreadyHere: string[]; notes: string[] };

/** Each item as a dropDevice on its page's Sheet, then its Wing and Location. */
function placeItems(document: PlotDocument, walk: WalkFile, sheetOfPage: ReadonlyMap<string, Sheet>, step: (action: PlotAction) => void, notes: string[]): Placed {
  const out: Placed = { list: [], notInJob: new Map(), alreadyHere: [], notes: [] };
  // The shared ids in the job, with the Tag each goes by here.
  const known = new Map(document.devices.map((device) => [deviceSuiteId(device), device.name]));
  const taken = new Set(document.devices.map((device) => device.name.trim().toLowerCase()));
  const pageOf = new Map((walk.pkg.pages ?? []).map((page) => [clean(page.pageId), page]));
  for (const item of walk.pkg.items ?? []) {
    const tag = clean(item.tag);
    const suiteId = clean(item.suiteId);
    const name = tag || "A device";
    if (suiteId && known.has(suiteId)) { out.alreadyHere.push(known.get(suiteId) ?? tag); continue; }
    const block = blockForItem(document, item);
    if (!block) {
      const category = [clean(item.library?.categoryName), clean(item.library?.typeName)].filter(Boolean).join(", ") || "No Category";
      out.notInJob.set(category, [...(out.notInJob.get(category) ?? []), tag]);
      continue;
    }
    if (!suiteId) { notes.push(`${name} has no shared id, so it is left out. Send the walk again from Walkthru.`); continue; }
    const sheet = sheetOfPage.get(clean(item.pageId));
    const plan = sheet?.viewport.underlay;
    if (!sheet || !plan) { notes.push(`${name} is on ${clean(item.pageId) || "no page"}, which this import has no plan for, so it is left out.`); continue; }
    if (!isFraction(item.position)) { notes.push(`${name} has no spot on its page, so it is left out.`); continue; }
    const at = underlayToViewport({ u: item.position.x, v: item.position.y }, plan.placement);
    const free = tag && !taken.has(tag.toLowerCase());
    step({ type: "dropDevice", sheetId: sheet.id, blockId: block.id, xIn: at.xIn, yIn: at.yIn, ...(free ? { tag } : {}), suiteId });
    if (free) taken.add(tag.toLowerCase());
    known.set(suiteId, tag);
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
