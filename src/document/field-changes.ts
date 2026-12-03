import { unzipSync, strFromU8 } from "fflate";
import { deviceSuiteId, type Block, type Category, type Device } from "./device.ts";
import { pageFraction, paperFromFraction } from "./kvjob.ts";
import { LAYER_FIELD_MARKS } from "./layers.ts";
import type { PlotAction, PlotDocument } from "./model.ts";
import { locationOf } from "./set-schedules/table.ts";
import { defaultHeads, type Shape } from "./shapes.ts";
import { allSheets, drawingNumber, type Sheet } from "./sheet.ts";
import { paperToPlan, planToPaper, sheetViewports } from "./viewports.ts";

/**
 * Field changes back from Survey (KAL-619, suite spec: "Plot owns each device's Tag and spot. Field changes come back
 * to Plot as suggestions the designer accepts or rejects"). Survey writes the same `.kvjob` Plot sends it, with
 * `sourceApp: "survey"`: its items keep Plot's shared id, and its red lines go in `annotations` as markups. Plot reads
 * it into suggestions and changes nothing until the designer accepts one.
 *
 * Plain rules only (SUITE-RULES): a Device is matched by its shared id, never by a guess. A page is matched by Plot's
 * own id for it (`source.nativeId` when Plot made the page), else its drawing number (`pageId`, B01). A new Device the
 * field found takes the Block whose name is exactly its Category Type.
 */

type Fraction = { readonly x: number; readonly y: number };
export type KvjobMarkup = {
  readonly kind: "markup";
  readonly shape: "line" | "arrow" | "polyline" | "polygon" | "pen" | "rectangle" | "ellipse" | "cloud" | "text";
  readonly pageId: string;
  readonly points: readonly Fraction[];
  readonly text?: string;
  readonly color?: string;
  readonly author?: string;
  readonly createdAt?: string;
};
type InPage = { readonly pageId?: string; readonly widthPt?: number; readonly heightPt?: number; readonly source?: { readonly app?: string; readonly nativeId?: string } };
type InItem = { readonly suiteId?: string; readonly tag?: string; readonly pageId?: string; readonly position?: Fraction; readonly location?: string; readonly library?: { readonly categoryEntryId?: string; readonly typeEntryId?: string; readonly categoryName?: string; readonly typeName?: string } };
export type FieldPackage = { readonly format?: string; readonly sourceApp?: string; readonly pages?: readonly InPage[]; readonly items?: readonly InItem[]; readonly annotations?: readonly unknown[] };

export type FieldSuggestion = { readonly n: number; readonly words: string; readonly tag?: string; readonly sheet?: string } & (
  | { readonly kind: "move"; readonly deviceId: string; readonly sheetId: string; readonly dxIn: number; readonly dyIn: number }
  | { readonly kind: "tag"; readonly deviceId: string; readonly newTag: string }
  | { readonly kind: "location"; readonly deviceId: string; readonly newLocation: string }
  | { readonly kind: "new"; readonly sheetId: string; readonly at: { xIn: number; yIn: number }; readonly blockId: string | null; readonly newTag: string; readonly suiteId?: string }
  | { readonly kind: "redline"; readonly sheetId: string; readonly shape: Shape }
);

type Unnumbered = FieldSuggestion extends infer T ? (T extends unknown ? Omit<T, "n"> : never) : never;

/** Matches Survey's MOVE_PT (1 PDF pt on the exported page): anything at or under this is the same spot (#529). */
const SAME_SPOT_PT = 1;
const SAME_SPOT_FALLBACK_IN = SAME_SPOT_PT / 72;
const FIELD_RED = "#d32f2f";

/** Read a `.kvjob` file's package. */
export function readFieldPackage(bytes: Uint8Array): FieldPackage {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new Error("This is not a job file. Pick a .kvjob file made by Survey, Walkthru or Plot.");
  }
  const raw = files["package.json"];
  if (!raw) throw new Error("This is not a job file: it has no package.json.");
  const pkg = JSON.parse(strFromU8(raw)) as FieldPackage;
  if (pkg.format !== "kalvoe.job") throw new Error("This is not a Kal Voe job file.");
  return pkg;
}

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const isFraction = (p: unknown): p is Fraction => !!p && Number.isFinite((p as Fraction).x) && Number.isFinite((p as Fraction).y);

function suitePageKeys(page: InPage): string[] {
  const keys: string[] = [];
  const app = clean(page.source?.app);
  const nativeId = clean(page.source?.nativeId);
  const pageId = clean(page.pageId);
  const push = (key: string) => {
    if (key && !keys.includes(key)) keys.push(key);
  };
  if (app && nativeId) push(`${app}:${nativeId}`);
  if (app && pageId) push(`${app}:${pageId}`);
  if (nativeId) push(`walkthru:${nativeId}`);
  if (pageId) push(`walkthru:${pageId}`);
  return keys;
}

function sheetOfPage(sheets: readonly Sheet[], page: InPage): Sheet | undefined {
  const native = page.source?.app === "plot" ? page.source.nativeId : undefined;
  const direct = sheets.find((sheet) => sheet.id === native) ?? sheets.find((sheet) => drawingNumber(sheet.id) === page.pageId);
  if (direct) return direct;
  // Walkthru→Plot→Survey→Plot send-back keeps Walkthru page ids (e.g. P01) while Plot's sheet is B02 with suitePage="walkthru:..." (#534).
  const keys = suitePageKeys(page);
  if (keys.length === 0) return undefined;
  return sheets.find((sheet) => Boolean(sheet.suitePage && keys.includes(sheet.suitePage)));
}

/** A spot on a page as plan inches on its Sheet's main view. */
function planAt(sheet: Sheet, page: InPage, at: Fraction): { xIn: number; yIn: number } {
  const paper = paperFromFraction(at, page.widthPt ?? 0, page.heightPt ?? 0);
  return paperToPlan(sheetViewports(sheet)[0]!, paper);
}

/** A red line as a Plot Shape on the Field marks Layer, in its Sheet's plan inches. Null for one Plot can't draw. */
export function markupShape(sheet: Sheet, page: InPage, mark: KvjobMarkup, id: string): Shape | null {
  const pts = (mark.points ?? []).filter(isFraction).map((p) => planAt(sheet, page, p));
  const color = /^#?[0-9a-f]{6}$/i.test(clean(mark.color)) ? `#${clean(mark.color).replace("#", "")}` : FIELD_RED;
  const stroke = { weightIn: 0.02, dash: [], color };
  const base = { id, layerId: LAYER_FIELD_MARKS, stroke };
  const box = () => ({ a: { xIn: Math.min(...pts.map((p) => p.xIn)), yIn: Math.min(...pts.map((p) => p.yIn)) }, b: { xIn: Math.max(...pts.map((p) => p.xIn)), yIn: Math.max(...pts.map((p) => p.yIn)) } });
  switch (mark.shape) {
    case "line":
      return pts.length >= 2 ? { ...base, geom: { kind: "line", a: pts[0]!, b: pts.at(-1)!, mid: null } } : null;
    case "arrow":
      return pts.length >= 2 ? { ...base, geom: { kind: "arrow", a: pts[0]!, b: pts.at(-1)!, mid: null, heads: defaultHeads({ start: false, end: true }) } } : null;
    case "polyline":
      return pts.length >= 2 ? { ...base, geom: { kind: "polyline", points: pts, closed: false } } : null;
    case "pen":
      return pts.length >= 2 ? { ...base, geom: { kind: "pen", points: pts } } : null;
    case "polygon":
      return pts.length >= 3 ? { ...base, geom: { kind: "polyline", points: pts, closed: true } } : null;
    case "rectangle":
      return pts.length >= 2 ? { ...base, geom: { kind: "rectangle", ...box() } } : null;
    case "ellipse": {
      if (pts.length < 2) return null;
      const { a, b } = box();
      const cx = (a.xIn + b.xIn) / 2, cy = (a.yIn + b.yIn) / 2, rx = (b.xIn - a.xIn) / 2, ry = (b.yIn - a.yIn) / 2;
      const ring = Array.from({ length: 48 }, (_, i) => ({ xIn: cx + rx * Math.cos((i / 48) * 2 * Math.PI), yIn: cy + ry * Math.sin((i / 48) * 2 * Math.PI) }));
      return { ...base, geom: { kind: "polyline", points: ring, closed: true } };
    }
    case "cloud":
      return pts.length >= 2 ? { ...base, geom: { kind: "cloud", ...box() } } : null;
    case "text": {
      const words = clean(mark.text);
      return pts.length >= 1 && words ? { ...base, geom: { kind: "text", origin: pts[0]!, widthIn: Math.max(1, words.length * 0.12), heightIn: 0.3, text: words, align: "left" } } as Shape : null;
    }
    default:
      return null;
  }
}

// The suite uses singular names for these built-in Categories. Plot's stencil uses plurals.
const suiteCategoryNames = [
  ["camera", "cameras"],
  ["door", "doors"],
  ["intercom", "intercoms"],
] as const;

/** Find the Category by library id, exact name, or a known suite name. */
export function categoryForLibrary(document: PlotDocument, lib: { readonly categoryEntryId?: string; readonly categoryName?: string }): Category | undefined {
  const categories = document.stencil.categories;
  const id = clean(lib.categoryEntryId);
  const name = clean(lib.categoryName);
  const byId = id ? categories.find((one) => one.libraryEntryId === id) : undefined;
  if (byId || !name) return byId;

  const exact = categories.find((one) => one.name.trim() === name);
  if (exact) return exact;

  const pair = suiteCategoryNames.find(([singular, plural]) => name.toLowerCase() === singular || name.toLowerCase() === plural);
  if (!pair) return undefined;
  const [singular, plural] = pair;
  const matches = categories.filter((one) => {
    const candidate = one.name.trim().toLowerCase();
    return candidate === singular || candidate === plural;
  });
  return matches.length === 1 ? matches[0] : undefined;
}

/**
 * Find the Block by Category Type library id, then by the exact Type name within the resolved Category.
 * If the item has no Type, use the Category's only Block when it has one.
 */
export function blockForItem(document: PlotDocument, item: InItem): Block | undefined {
  const lib = item.library ?? {};
  const blocks = document.stencil.blocks;
  const typeId = clean(lib.typeEntryId);
  const byId = typeId ? blocks.find((one) => one.libraryEntryId === typeId) : undefined;
  if (byId) return byId;
  const catId = clean(lib.categoryEntryId);
  const catName = clean(lib.categoryName);
  const category = categoryForLibrary(document, lib);
  if ((catId || catName) && !category) return undefined;
  const inCategory = category ? blocks.filter((one) => one.categoryId === category.id) : blocks;
  const typeName = clean(lib.typeName);
  if (typeName) return inCategory.find((one) => one.name.trim() === typeName);
  return category && inCategory.length === 1 ? inCategory[0] : undefined;
}

/** What the field changed, as numbered suggestions. Nothing is written. */
/**
 * The one line that sums up a read of the field file. "The job already matches" only when nothing was left out:
 * a file whose every item sits on a page this job does not have is not a match (tester report Plot #547).
 */
export function fieldSummaryLine(suggestions: number, notes: readonly string[]): string {
  if (suggestions > 0) return `${suggestions} change${suggestions === 1 ? "" : "s"} from the field. Nothing changes until you accept. Red lines go on the Field marks Layer.`;
  if (notes.length === 0) return "Nothing to change: the job already matches the field.";
  const offPage = notes.some((note) => note.includes("is on no page of this job"));
  return offPage
    ? `Nothing here can go into this job: ${notes.length === 1 ? "the item is" : `all ${notes.length} items are`} on pages it doesn't have. Import the walk into this job first, then import the field changes.`
    : `Nothing here can go into this job. ${notes.length === 1 ? "The item below is" : `The ${notes.length} items below are`} left out.`;
}

export function fieldSuggestions(document: PlotDocument, pkg: FieldPackage): { suggestions: FieldSuggestion[]; notes: string[] } {
  const sheets = allSheets(document);
  const pages = new Map((pkg.pages ?? []).map((page) => [clean(page.pageId), page]));
  const bySuite = new Map(document.devices.map((device) => [deviceSuiteId(device), device]));
  const out: FieldSuggestion[] = [];
  const notes: string[] = [];
  const push = (s: Unnumbered) => out.push({ ...s, n: out.length + 1 } as FieldSuggestion);
  for (const item of pkg.items ?? []) {
    const page = pages.get(clean(item.pageId));
    const sheet = page ? sheetOfPage(sheets, page) : undefined;
    const device = item.suiteId ? bySuite.get(item.suiteId) : undefined;
    const newTag = clean(item.tag);
    if (!device) {
      if (!sheet || !page || !isFraction(item.position)) { notes.push(`${newTag || "A Device"} is on no page of this job, so it is left out.`); continue; }
      const typeName = clean(item.library?.typeName);
      const block = blockForItem(document, item);
      push({ kind: "new", sheetId: sheet.id, at: planAt(sheet, page, item.position), blockId: block?.id ?? null, newTag, ...(clean(item.suiteId) ? { suiteId: clean(item.suiteId) } : {}), tag: newTag, sheet: drawingNumber(sheet.id), words: block ? `Add ${newTag || "a Device"} (${block.name}) the field found on ${drawingNumber(sheet.id)}` : `The field found ${newTag || "a Device"} (${[clean(item.library?.categoryName), typeName].filter(Boolean).join(", ") || "no Category"}) on ${drawingNumber(sheet.id)}. No Block in this job matches it, so add it by hand` });
      continue;
    }
    moveOf(device, sheet, page, item, push);
    if (newTag && newTag !== device.name) push({ kind: "tag", deviceId: device.id, newTag, tag: device.name, words: `Retag ${device.name} as ${newTag}` });
    const newLocation = clean(item.location);
    const was = clean(locationOf(device, document as never));
    if (newLocation && newLocation !== was) push({ kind: "location", deviceId: device.id, newLocation, tag: device.name, words: `${device.name}'s Location: "${was || "blank"}" to "${newLocation}"` });
  }
  for (const raw of pkg.annotations ?? []) {
    const mark = raw as KvjobMarkup;
    if (mark?.kind !== "markup") continue;
    const page = pages.get(clean(mark.pageId));
    const sheet = page ? sheetOfPage(sheets, page) : undefined;
    // Its id comes from the mark itself, so a red line already accepted is not suggested again.
    const id = `field-mark-${markKey(mark)}`;
    if (sheet?.shapes.some((one) => one.id === id)) continue;
    const shape = sheet && page ? markupShape(sheet, page, mark, id) : null;
    if (!sheet || !shape) { notes.push(`A ${mark.shape ?? "mark"} on ${clean(mark.pageId) || "no page"} can't be drawn in Plot, so it is left out.`); continue; }
    const who = clean(mark.author);
    push({ kind: "redline", sheetId: sheet.id, shape, sheet: drawingNumber(sheet.id), words: `Red line on ${drawingNumber(sheet.id)}: ${mark.shape}${clean(mark.text) ? ` "${clean(mark.text)}"` : ""}${who ? ` by ${who}` : ""}` });
  }
  return { suggestions: out, notes };
}

/** A short stable key for a markup: its page, shape, points and words. */
function markKey(mark: KvjobMarkup): string {
  const text = JSON.stringify([mark.pageId, mark.shape, (mark.points ?? []).map((p) => [Number(p.x).toFixed(5), Number(p.y).toFixed(5)]), mark.text ?? ""]);
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h.toString(36);
}

function moveOf(device: Device, sheet: Sheet | undefined, page: InPage | undefined, item: InItem, push: (s: Unnumbered) => void): void {
  const at = device.placement;
  if (at.kind !== "placed" || !sheet || !page || !isFraction(item.position)) return;
  if (sheet.id !== at.sheetId) return;
  const vp = sheetViewports(sheet)[0]!;
  const to = planAt(sheet, page, item.position);
  const a = planToPaper(vp, { xIn: at.xIn, yIn: at.yIn });
  const b = planToPaper(vp, to);
  const paperIn = Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn);
  const widthPt = Number(page.widthPt) || 0;
  const heightPt = Number(page.heightPt) || 0;
  if (widthPt > 0 && heightPt > 0) {
    const from = pageFraction(a, widthPt, heightPt);
    const movedPt = Math.hypot((item.position.x - from.x) * widthPt, (item.position.y - from.y) * heightPt);
    if (movedPt <= SAME_SPOT_PT) return;
  } else if (paperIn <= SAME_SPOT_FALLBACK_IN) {
    return;
  }
  push({ kind: "move", deviceId: device.id, sheetId: sheet.id, dxIn: to.xIn - at.xIn, dyIn: to.yIn - at.yIn, tag: device.name, sheet: drawingNumber(sheet.id), words: `Move ${device.name} ${paperIn.toFixed(2)} in on the printed ${drawingNumber(sheet.id)}, where the field put it` });
}

/** The desk actions that accept these suggestions, as one undo step. */
export function acceptActions(document: PlotDocument, accepted: readonly FieldSuggestion[]): PlotAction[] {
  const actions: PlotAction[] = [];
  const marks = new Map<string, Shape[]>();
  for (const s of accepted) {
    if (s.kind === "move") actions.push({ type: "moveDevices", sheetId: s.sheetId, deviceIds: [s.deviceId], dxIn: s.dxIn, dyIn: s.dyIn });
    else if (s.kind === "tag") actions.push({ type: "editScheduleField", deviceId: s.deviceId, field: "tag", value: s.newTag });
    else if (s.kind === "location") actions.push({ type: "editScheduleField", deviceId: s.deviceId, field: "location", value: s.newLocation });
    else if (s.kind === "new") {
      if (!s.blockId) throw new Error(`${s.words}.`);
      actions.push({ type: "dropDevice", sheetId: s.sheetId, blockId: s.blockId, xIn: s.at.xIn, yIn: s.at.yIn, ...(s.newTag ? { tag: s.newTag } : {}), ...(s.suiteId ? { suiteId: s.suiteId } : {}) });
    } else marks.set(s.sheetId, [...(marks.get(s.sheetId) ?? []), s.shape]);
  }
  for (const [sheetId, shapes] of marks) {
    const taken = new Set(allSheets(document).find((sheet) => sheet.id === sheetId)?.shapes.map((shape) => shape.id) ?? []);
    let k = 0;
    const fresh = shapes.map((shape) => { let id = shape.id; while (taken.has(id)) id = `field-mark-${Date.now().toString(36)}-${(k += 1)}`; taken.add(id); return { ...shape, id }; });
    actions.push({ type: "addFieldMarks", sheetId, shapes: fresh });
  }
  return actions;
}
