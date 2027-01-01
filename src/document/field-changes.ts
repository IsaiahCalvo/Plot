import { strFromU8 } from "fflate";
import { ArchiveLimitError, unzipJobFile } from "./safe-unzip.ts";
import { deviceField, deviceSuiteId, parseChecklistAnswers, type Block, type Category, type ChecklistAnswer, type Device, type FieldEvidence, type FieldTaken, type JobAttachment } from "./device.ts";
import { sheetOfKey } from "./sheet-keys.ts";
import { fieldRemovedDevice } from "./field-removed.ts";
import { itemText, markupGeometry, pageFraction, paperFromFraction } from "./kvjob.ts";
import { floorAreaAt } from "./floor-areas.ts";
import { floorLabel, sheetFloorLabel } from "./floor-label.ts";
import { LAYER_FIELD_MARKS } from "./layers.ts";
import type { PlotAction, PlotDocument } from "./model.ts";
import { CANVAS_TO_11X17 } from "./paper-tokens.ts";
import { PT_PER_IN } from "./pdf-write.ts";
import { boldWidthIn, shapeTextHeightIn, SHAPE_TEXT_PAD_X_IN, SHAPE_TEXT_PT } from "./print-text.ts";
import { locationOf, typicalOf } from "./set-schedules/table.ts";
import { typicalName } from "./typical-checklist.ts";
import { typicalCode, type Typical } from "./typicals.ts";
import { boxTurnCorners, defaultHeads, geomBox, type Shape } from "./shapes.ts";
import { allSheets, drawingNumber, holdsDevices, type Sheet } from "./sheet.ts";
import { paperToPlan, planToPaper, sheetViewports } from "./viewports.ts";
import { underlayToViewport, viewportToUnderlay } from "./scale.ts";
import { collectMedia, mediaWords, newMedia, walkPhoto, type WalkMedia } from "./walk-media.ts";
import { withMarkFacts } from "./mark-facts.ts";
import { cameAsMark, type FieldFacts, type FieldMarkTaken, factsTaken, isFieldPicture, looksOther, markChangedHere, markTaken, sameMarkDeletedHere, wholeMarkDeletedHere } from "./field-mark-memory.ts";
import { withFieldParts } from "./mark-parts.ts";
import { inkInOnePiece, isErasedInk, type LookedMarkup, markKind, markLook, measureShapes, restyled, rewordedLook, turnedBox } from "./walk-mark-look.ts";
import { blockForItem, categoryForLibrary, categoryChanges, categoryMatch, plainBlockOf, plainBlocks, plainName, typicalForItem, libraryWords, type CameAgain, type SuiteLibrary } from "./suite-category.ts";
import { closetKeyOf, gearClosetName, modelClosetText, type WallFieldHost } from "./wall-fields/closets.ts";
import { distinctWalkSuiteId, shownSpot, walkPageKey } from "./walk-page.ts";
import { stickyShape } from "./walk-placed-marks.ts";
import { walkMemory, type WalkSent } from "./walk-record.ts";

/**
 * Field changes back from Survey (KAL-619, suite spec: "Plot owns each device's Tag and spot. Field changes come back
 * to Plot as suggestions the designer accepts or rejects"). Survey writes the same `.kvjob` Plot sends it, with
 * `sourceApp: "survey"`: its items keep Plot's shared id, and its red lines go in `annotations` as markups. Plot reads
 * it into suggestions and changes nothing until the designer accepts one.
 *
 * Plain rules only (SUITE-RULES): a Device is matched by its shared id, never by a guess. A page is matched by Plot's
 * own id for it (`source.nativeId` when Plot made the page), a Walkthru page by the Sheet a walk import made from it
 * (`Sheet.suitePage`), else its drawing number (`pageId`, B01). A new Device the
 * field found takes the Block whose name is exactly its Category Type, else the Typical its Category is named after,
 * else its Category's plain Block, as a walk's do.
 */

type Fraction = { readonly x: number; readonly y: number };
export type KvjobMarkup = {
  readonly kind: "markup";
  readonly id?: string;
  readonly shape: "line" | "arrow" | "polyline" | "polygon" | "pen" | "rectangle" | "ellipse" | "cloud" | "text" | "callout";
  readonly pageId: string;
  readonly points: readonly Fraction[];
  readonly text?: string;
  readonly color?: string;
  readonly author?: string;
  readonly createdAt?: string;
};
type InPage = { readonly pageId?: string; readonly title?: string; readonly widthPt?: number; readonly heightPt?: number; readonly source?: { readonly app?: string; readonly nativeId?: string };
  /** This job's own Sheet, in a walk made from this job (walk-own-pages.ts). */
  readonly ownSheet?: string; /** The crew uploaded a version of their own of this drawing in Survey. Its plan stays there. */ readonly ownPlan?: boolean };

/** Whether the job has a closet of this name or room, so a panel put there moves into it (wall-fields/closets.ts). */
const closetNamed = (document: PlotDocument, words: string): boolean =>
  (document.closets ?? []).some((closet) => [closet.name, closet.room, modelClosetText(closet, document.closets)].some((name) => closetKeyOf(name) === closetKeyOf(words)));

type InItem = IncomingFieldEvidence & { /** One of several Devices with its shared id. */ readonly copy?: boolean; readonly source?: { readonly app?: string; readonly nativeId?: string }; readonly suiteId?: string; readonly tag?: string; readonly pageId?: string; readonly position?: Fraction; /** Null when the field cleared it. */ readonly location?: string | null; readonly building?: string; /** Null when the field cleared it. */ readonly wing?: string | null; readonly floor?: string | number; readonly mediaIds?: readonly string[]; readonly library?: SuiteLibrary;
  /** When each word was last taken here, as far as the job in Survey knew. An older Survey leaves it out. */ readonly takenSeen?: { readonly [K in keyof FieldTaken]?: string };
  /** Media the field took off it. */ readonly mediaOff?: readonly string[];
  /** What the field changed, told, and then put back, all since the last job came to it. */ readonly undone?: readonly string[];
  /** Words a walk brought straight to Survey: that walk's id and time. */ readonly walkSaid?: { readonly [K in "location" | "note"]?: { readonly said?: string; readonly id?: string; readonly at?: string } };
  /** The field deleted it, told, and has it again. */ readonly back?: boolean };
export type FieldPackage = { readonly format?: string; readonly sourceApp?: string; /** When the file was made. */ readonly exportedAt?: string; readonly pages?: readonly InPage[]; readonly items?: readonly InItem[]; readonly annotations?: readonly unknown[];
  readonly job?: { readonly suiteJobId?: string; readonly name?: string; readonly source?: { readonly app?: string } };
  /** Survey must list only the original marks it successfully hydrated and inspected. */
  readonly inspectedMarkups?: readonly { readonly pageId: string; readonly id: string }[];
  /** Devices Plot sent that the field deleted. Survey lists only the ones it had and deleted. */
  readonly removed?: readonly { readonly suiteId?: string; readonly tag?: string; readonly pageId?: string; readonly nativeId?: string }[];
  /** What the field added to a device, by its shared id: `{ mediaId, kind: "photo", file: "media/...", suiteId }`. */
  readonly media?: readonly WalkMedia[];
  /** The photos each walk brought straight to Survey, by device (mediaBySurvey). */
  readonly walkMedia?: unknown;
  /** The zip's own files, for the media. Only `readFieldPackage` sets it. */
  readonly files?: Readonly<Record<string, Uint8Array>>;
};

export type FieldCandidate = { readonly deviceId: string; readonly tag: string; readonly sheet: string };
export type FieldChoice = {
  readonly pickKey: string;
  readonly suiteId: string;
  readonly label: string;
  readonly candidates: readonly FieldCandidate[];
  readonly pickedDeviceId?: string;
};
/** Chosen Device id (or Tag) for each ambiguous field item, keyed by `pickKey` (or `suiteId`). */
export type FieldPicks = Readonly<Record<string, string>>;

export type FieldSuggestion = { readonly n: number; readonly words: string; readonly tag?: string; readonly sheet?: string;
  /** What Survey said, for the Device to remember once it is taken. */ readonly taken?: FieldTaken; /** The same for a red line. */ readonly markTaken?: FieldMarkTaken;
  /** When Survey made the file, on an offer that brings the mark's Note or Subject. */ readonly factsAt?: string } & (
  | { readonly kind: "move"; readonly deviceId: string; readonly sheetId: string; readonly dxIn: number; readonly dyIn: number; readonly fromSheetId?: string; readonly at?: { readonly xIn: number; readonly yIn: number } }
  | { readonly kind: "tag"; readonly deviceId: string; readonly newTag: string }
  | { readonly kind: "description"; readonly deviceId: string; readonly newDescription: string; readonly evidence?: FieldEvidence }
  | { readonly kind: "location"; readonly deviceId: string; readonly newLocation: string }
  /** Another Category there: the Block it is here now. `walkCategory` is the walk's own word for it. */
  | { readonly kind: "block"; readonly deviceId: string; readonly blockId: string; readonly typicalId?: string; readonly walkCategory?: string; readonly mine?: boolean }
  | { readonly kind: "wing"; readonly deviceId: string; readonly newWing: string }
  | { readonly kind: "remove"; readonly deviceId: string }
  /** `bringBack`: the Device deleted here for the field that goes back as it was, by its id. */
  | { readonly kind: "new"; readonly bringBack?: string; readonly sheetId: string; readonly at: { xIn: number; yIn: number }; readonly blockId: string | null; readonly typicalId?: string; readonly newTag: string; readonly suiteId?: string; readonly location?: string; readonly wing?: string; readonly evidence?: FieldEvidence; readonly description?: string; readonly attachments?: readonly JobAttachment[] }
  | { readonly kind: "photos"; readonly deviceId: string; readonly attachments: readonly JobAttachment[]; /** The ones the field took off it, by id. */ readonly takeOff?: readonly string[] }
  /** `reading` is a measurement's number, drawn beside it. */
  | { readonly kind: "redline"; readonly sheetId: string; readonly shape: Shape; readonly reading?: Shape }
  /** `drawn`: the mark as the field has it, when the designer changed another part of it. */
  | { readonly kind: "redline-update"; readonly sheetId: string; readonly shape: Shape; readonly drawn?: Shape; readonly reading?: Shape; /** Only its Note and Subject changed there. */ readonly wordsOnly?: true }
  | { readonly kind: "redline-remove"; readonly sheetId: string; readonly shapeId: string }
  | { readonly kind: "ambiguous"; readonly pickKey: string; readonly suiteId: string; readonly candidates: readonly FieldCandidate[] }
);

type Unnumbered = FieldSuggestion extends infer T ? (T extends unknown ? Omit<T, "n"> : never) : never;

/** Matches Survey's MOVE_PT (1 PDF pt on the exported page): anything at or under this is the same spot (#529). */
const SAME_SPOT_PT = 1;
const SAME_SPOT_FALLBACK_IN = SAME_SPOT_PT / PT_PER_IN;
const SURVEY_SPOT_DECIMALS = 5;
const FIELD_RED = "#d32f2f";

/** Read a `.kvjob` file's package. */
export function readFieldPackage(bytes: Uint8Array): FieldPackage {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipJobFile(bytes);
  } catch (error) {
    if (error instanceof ArchiveLimitError) throw error;
    throw new Error("This is not a job file. Pick a .kvjob file made by Survey, Walkthru or Plot.");
  }
  const raw = files["package.json"];
  if (!raw) throw new Error("This is not a job file: it has no package.json.");
  const pkg = JSON.parse(strFromU8(raw)) as FieldPackage;
  if (pkg.format !== "kalvoe.job") throw new Error("This is not a Kal Voe job file.");
  return { ...pkg, files };
}

/** Where a Survey drawing sent on its own keeps what the field changed in the Plot job it came from (KAL-1055). */
const FIELD_CHANGES_FILE = "field-changes.kvjob";

/** The file that says what the field changed: the one inside a Survey drawing sent on its own, else the file itself. */
export function fieldChangesIn(bytes: Uint8Array): Uint8Array {
  const pkg = readFieldPackage(bytes);
  const inside = pkg.sourceApp === "survey" ? pkg.files?.[FIELD_CHANGES_FILE] : undefined;
  return inside ? Uint8Array.from(inside) : bytes;
}

/** The Plot job a package Survey wrote belongs to, or undefined for a job that did not start in Plot. */
export function plotReturnJobId(pkg: FieldPackage | null | undefined): string | undefined {
  return pkg?.sourceApp === "survey" && pkg.job?.source?.app === "plot" ? clean(pkg.job.suiteJobId) || undefined : undefined;
}

/**
 * Said when Survey made these changes on another job than this one, such as the job this one was duplicated from: a
 * copy has the same devices, so its changes look right in either (KAL-1055). Blank when they belong here.
 */
export function otherJobWords(document: PlotDocument, pkg: FieldPackage): string {
  const jobId = plotReturnJobId(pkg)?.toLowerCase();
  if (!jobId || [document.project.id, document.project.suite?.jobId].some((id) => id?.toLowerCase() === jobId)) return "";
  const name = clean(pkg.job?.name);
  return `These changes were made on another job${name && name !== document.project.name ? `, “${name}”` : ""}. Check that they belong here before you accept.`;
}

/**
 * Said when Survey's changes belong to a Plot document this device doesn't have. Its printed Pages still open as a new
 * document, with each device drawn over its own print, so the person must know that the original stays as it is
 * (KAL-1055). Blank for anything that didn't start in Plot.
 */
export function awayJobWords(pkg: FieldPackage): string {
  if (!plotReturnJobId(pkg)) return "";
  const name = clean(pkg.job?.name);
  return `These changes belong to ${name ? `“${name}”, a Plot document` : "a Plot document"} that is not on this device. To change it, close this, open that document on this device, then import this file again. Import leaves it as it is and makes a new one from Survey's printed Pages.`;
}

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const isFraction = (p: unknown): p is Fraction => !!p && Number.isFinite((p as Fraction).x) && Number.isFinite((p as Fraction).y);

/** What a person calls a page of the file: its title, not the id Survey or Walkthru keeps it by. */
function pageName(page: InPage | undefined, pageId: string): string {
  return clean(page?.title).replace(/\.pdf$/i, "") || pageId;
}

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

/** Walkthru pages keep their own spot frame when Survey returns them. */
const fromWalkthru = (page: InPage | undefined, sourceApp: string | undefined): boolean => (page?.source?.app ?? sourceApp) === "walkthru";

/**
 * The Sheet a page of the file is. In a file Walkthru wrote (GitHub #534), a page is only the Sheet an import made
 * from it (`Sheet.suitePage`); Walkthru's P01 is never read as a Plot drawing number. Otherwise: the Sheet the job file
 * had by that key (sheet-keys.ts), else the drawing number (B01) unless that Sheet went out by another key, else a Sheet whose `suitePage` names the page (a Survey send-back of a walk, #619).
 */
export function sheetOfPage(sheets: readonly Sheet[], page: InPage, sourceApp: string | undefined): Sheet | undefined {
  if (page.ownSheet) return sheets.find((sheet) => sheet.id === page.ownSheet);
  if (fromWalkthru(page, sourceApp)) {
    const key = walkPageKey(page);
    return key ? sheets.find((sheet) => sheet.suitePage === key) : undefined;
  }
  const native = page.source?.app === "plot" ? page.source.nativeId : undefined;
  const direct = (native ? sheetOfKey(sheets, native) : undefined) ?? sheets.find((sheet) => drawingNumber(sheet.id) === page.pageId && !(native && sheet.suiteKey));
  if (direct) return direct;
  // Walkthru→Plot→Survey→Plot send-back keeps Walkthru page ids (e.g. P01) while Plot's sheet is B02 with suitePage="walkthru:..." (#534).
  const keys = suitePageKeys(page);
  if (keys.length === 0) return undefined;
  return sheets.find((sheet) => Boolean(sheet.suitePage && keys.includes(sheet.suitePage)));
}

type ToPlan = (at: Fraction) => { xIn: number; yIn: number };
/** The Sheet a page is; `toPlan` reads a spot of the file there, `toPage` puts a plan spot back in the file's frame. */
type OnSheet = { readonly sheet: Sheet; readonly toPlan: ToPlan; readonly toPage: (at: { xIn: number; yIn: number }) => Fraction; readonly widthPt: number; readonly heightPt: number };

/**
 * The Sheet a page is, and how a spot on it reads as plan inches there. A Plot or Survey spot is a fraction of the
 * exported page. In a file Walkthru wrote, or on a drawing Survey sent first, a spot is a fraction of its plan page, upright, so it reads through the
 * plan the import placed and the page's turn, exactly as the import put the Device there.
 */
function onSheet(sheets: readonly Sheet[], page: InPage, sourceApp: string | undefined, turns: ReadonlyMap<string, number>): OnSheet | undefined {
  const sheet = sheetOfPage(sheets, page, sourceApp);
  if (!sheet) return undefined;
  const widthPt = Number(page.widthPt) || 0;
  const heightPt = Number(page.heightPt) || 0;
  const plan = sheet.viewport.underlay;
  // A drawing that started in Survey made this Sheet, so its page is the plan, as a walk's is.
  const madeIt = page.source?.app === "survey" && sheet.suitePage !== undefined && sheet.suitePage === walkPageKey(page, "survey");
  if (!(fromWalkthru(page, sourceApp) || madeIt) || !plan) {
    const vp = sheetViewports(sheet)[0]!;
    return { sheet, widthPt, heightPt, toPlan: (at) => planAt(sheet, page, at), toPage: (at) => pageFraction(planToPaper(vp, at), widthPt, heightPt) };
  }
  const turn = turns.get(clean(page.pageId)) ?? 0;
  return {
    sheet, widthPt, heightPt,
    toPlan: (at) => { const spot = shownSpot(at, turn); return underlayToViewport({ u: spot.x, v: spot.y }, plan.placement); },
    // Back from the plan to the upright page: turning the other way undoes the page's turn.
    toPage: (at) => { const uv = viewportToUnderlay(at, plan.placement); return shownSpot({ x: uv.u, y: uv.v }, (360 - turn) % 360); },
  };
}

/** A spot on a page as plan inches on its Sheet's main view. */
export function planAt(sheet: Sheet, page: Pick<InPage, "widthPt" | "heightPt">, at: Fraction): { xIn: number; yIn: number } {
  const paper = paperFromFraction(at, page.widthPt ?? 0, page.heightPt ?? 0);
  return paperToPlan(sheetViewports(sheet)[0]!, paper);
}

/** The widest a field note's box starts before it wraps: a readable column, a little wider than a new Text box. */
const FIELD_TEXT_WRAP_IN = 4;
const FIELD_TEXT_INSET_IN = 0.04;

/**
 * A field note's box (Walkthru, Survey). The .kvjob gives only the note's corner, so Plot sizes the box itself. A short
 * note keeps one line, as before. A long one wraps in a column inside the Sheet's drawing, widened until all its lines
 * fit the drawing's height, and moved back inside the frame if it would run past it. It once took 0.12 in per letter
 * on one line, so a 4,000-letter note was a box 480 in wide that ran off the Sheet and lost most of its words in the
 * Issue PDF (Plot #732).
 */
function fieldTextBox(sheet: Sheet, origin: { xIn: number; yIn: number }, words: string): { origin: { xIn: number; yIn: number }; widthIn: number; heightIn: number } {
  const oneLine = Math.max(1, words.length * 0.12);
  if (oneLine <= FIELD_TEXT_WRAP_IN && !words.includes("\n")) return { origin, widthIn: oneLine, heightIn: 0.3 };
  const vp = sheetViewports(sheet)[0]!;
  const { xIn, yIn, widthIn: fw, heightIn: fh } = vp.frame;
  const corners = [{ xIn, yIn }, { xIn: xIn + fw, yIn }, { xIn, yIn: yIn + fh }, { xIn: xIn + fw, yIn: yIn + fh }].map((q) => paperToPlan(vp, q));
  const left = Math.min(...corners.map((q) => q.xIn)) + FIELD_TEXT_INSET_IN;
  const top = Math.min(...corners.map((q) => q.yIn)) + FIELD_TEXT_INSET_IN;
  const roomW = Math.max(1, Math.max(...corners.map((q) => q.xIn)) - FIELD_TEXT_INSET_IN - left);
  const roomH = Math.max(0.3, Math.max(...corners.map((q) => q.yIn)) - FIELD_TEXT_INSET_IN - top);
  const longestLine = Math.max(...words.split("\n").map((line) => boldWidthIn(line, SHAPE_TEXT_PT))) + SHAPE_TEXT_PAD_X_IN * 2 + 0.01;
  let widthIn = Math.min(roomW, FIELD_TEXT_WRAP_IN, longestLine);
  let heightIn = Math.max(0.3, shapeTextHeightIn(words, widthIn));
  while (heightIn > roomH && widthIn < Math.min(roomW, longestLine)) {
    widthIn = Math.min(roomW, longestLine, widthIn + 0.5);
    heightIn = Math.max(0.3, shapeTextHeightIn(words, widthIn));
  }
  const at = {
    xIn: Math.min(Math.max(left, origin.xIn), left + roomW - widthIn),
    yIn: heightIn >= roomH ? top : Math.min(Math.max(top, origin.yIn), top + roomH - heightIn),
  };
  return { origin: at, widthIn, heightIn };
}

/** A red line as a Plot Shape on the Field marks Layer, in its Sheet's plan inches. Null for one Plot can't draw. */
export function markupShape(sheet: Sheet, page: InPage, mark: KvjobMarkup, id: string, toPlan: ToPlan = (p) => planAt(sheet, page, p)): Shape | null {
  const pts = Array.isArray(mark.points) ? mark.points.filter(isFraction).map(toPlan) : [];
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
    case "callout": {
      const words = clean(mark.text);
      return pts.length >= 2 && words ? {
        ...base,
        geom: { kind: "callout", tip: pts[0]!, ...(pts.length >= 3 ? { knee: pts[1]! } : {}), ...fieldTextBox(sheet, pts.at(-1)!, words), text: words },
      } : null;
    }
    case "text": {
      const words = clean(mark.text);
      return pts.length >= 1 && words ? { ...base, geom: { kind: "text", ...fieldTextBox(sheet, pts[0]!, words), text: words, align: "left" } } as Shape : null;
    }
    default:
      return null;
  }
}

/** The picture where the field left it, and as see-through. Null when nothing you can see changed. */
function movedPicture(picture: Shape & { readonly geom: Extract<Shape["geom"], { kind: "image" }> }, mark: LookedMarkup, where: OnSheet): Shape | null {
  const corners = Array.isArray(mark.points) && mark.points.length === 4 && mark.points.every(isFraction) ? mark.points.map(where.toPlan) : [];
  const box = turnedBox(corners);
  if (!box) return null;
  const { opacity: was = 1, ...line } = picture.stroke;
  const opacity = typeof mark.style?.opacity === "number" ? Math.min(1, Math.max(0, mark.style.opacity)) : was;
  const within = inPerPt(where) / 2;
  const stays = boxTurnCorners(picture).every((corner, index) => Math.hypot(corner.xIn - corners[index]!.xIn, corner.yIn - corners[index]!.yIn) <= within);
  if (stays && Math.abs(opacity - was) < 0.005) return null;
  const { turnDeg: _turn, ...rest } = picture;
  return {
    ...(stays ? picture : { ...rest, geom: { ...picture.geom, a: box.a, b: box.b }, ...(box.deg ? { turnDeg: box.deg } : {}) }),
    stroke: { ...line, ...(opacity < 1 ? { opacity } : {}) },
  };
}

/** What one of the page's points is on the Sheet, or on the plan in a Viewport. */
function inPerPt({ widthPt, toPlan }: Pick<OnSheet, "widthPt" | "toPlan">): number {
  const [a, b] = [toPlan({ x: 0, y: 0 }), toPlan({ x: 0.1, y: 0 })];
  return widthPt > 0 ? Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn) / (widthPt * 0.1) : 1 / PT_PER_IN;
}

/** The same Shape with the look the field gave it: a note at its own size and in its own box, a line at its own width. */
function fieldLook(shape: Shape, mark: KvjobMarkup, where: Pick<OnSheet, "widthPt" | "toPlan">): Shape {
  return markLook(shape, mark as LookedMarkup, inPerPt(where), where.toPlan);
}

export { plainName, categoryMatch, categoryForLibrary, plainBlocks, plainBlockOf, blockForItem, typicalForItem };

export type IncomingFieldEvidence = Omit<FieldEvidence, "notes" | "description"> & {
  /** Null when the field cleared it. */
  readonly description?: string | null;
  readonly notes?: string | readonly (string | { readonly text?: string })[];
  /** What the field's note and answers were when Plot last sent them (Survey), so only what this person changed counts. */
  readonly was?: {
    readonly notes?: string;
    readonly answers?: Readonly<Record<string, unknown>>;
    /** The notes this crew's earlier files gave since that job, so one of theirs is known from another crew's. */
    readonly toldNotes?: readonly string[];
  };
};

/**
 * Two crews hold the same job. What the second one sends must not undo the first: Plot's note takes the lines this
 * crew took out and put in, and keeps the rest. Survey does the same with a job that comes again (`mergedNote`).
 */
function mergedNote(was: string, now: string, field: string): string {
  const linesOf = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);
  const [old, here, own] = [linesOf(was), linesOf(now), linesOf(field)];
  const same = (a: readonly string[], b: readonly string[]) => a.join("\n") === b.join("\n");
  if (same(own, old)) return now;
  if (same(here, old) || same(here, own)) return field;
  const out = new Set(old.filter((line) => !own.includes(line)));
  const kept = now.split("\n").filter((line) => !out.has(line.trim()));
  return clean([...kept, ...own.filter((line) => !old.includes(line) && !here.includes(line))].join("\n"));
}

/** Plot's answers with the ones this crew gave, changed or took back since Plot sent them. */
function mergedAnswers(was: Readonly<Record<string, unknown>>, now: readonly ChecklistAnswer[], field: readonly ChecklistAnswer[]): ChecklistAnswer[] {
  const changed = field.filter((one) => one.selection !== was[one.id]);
  const gone = new Set(Object.keys(was).filter((id) => !field.some((one) => one.id === id)));
  const kept = now.filter((one) => !gone.has(one.id)).map((one) => changed.find((own) => own.id === one.id) ?? one);
  return [...kept, ...changed.filter((one) => !kept.some((own) => own.id === one.id))];
}

const answersLine = (answers: readonly ChecklistAnswer[]): string =>
  answers.map(({ label, selection }) => `${label}${/[?:]$/.test(label) ? "" : ":"} ${selection}`).join("; ");

function evidenceNotes(value: IncomingFieldEvidence["notes"]): string {
  if (!Array.isArray(value)) return clean(value);
  return value.map((note: unknown) => clean(
    note && typeof note === "object" && "text" in note ? note.text : note,
  )).filter(Boolean).join("\n");
}

export function surveyEvidence(item: IncomingFieldEvidence, device?: Device): { structured: FieldEvidence; newDescription: string } {
  const prior = device?.fieldEvidence;
  const checklistValue = typeof item.checklist === "string" ? clean(item.checklist) || undefined : item.checklist;
  const summary = clean(item.checklistSummary);
  const now = device ? itemText(device) : undefined;
  const was = item.was;
  const answers = was?.answers && now ? mergedAnswers(was.answers, now.checklistAnswers ?? [], parseChecklistAnswers(item.checklistAnswers) ?? []) : undefined;
  const line = answers && (answers.length ? answersLine(answers) : undefined);
  const structured: FieldEvidence = was && now && answers ? {
    description: item.description === null ? undefined : clean(item.description) || now.description,
    notes: mergedNote(clean(was.notes), clean(now.notes), evidenceNotes(item.notes)) || undefined,
    // The checklist line stays in its own words until an answer changes.
    checklist: JSON.stringify(answers) === JSON.stringify(now.checklistAnswers ?? []) ? prior?.checklist : line,
    checklistSummary: JSON.stringify(answers) === JSON.stringify(now.checklistAnswers ?? []) ? prior?.checklistSummary : undefined,
    checklistAnswers: answers.length ? answers : undefined,
  } : {
    // Plot sends a Device's Description as the item's notes (KAL-958), so a Device with no field evidence takes the
    // notes as its whole Description; it keeps its Description only when the item still carries it as `description`.
    description: clean(item.description) || prior?.description,
    notes: evidenceNotes(item.notes) || prior?.notes,
    checklist: checklistValue ?? (summary || prior?.checklist),
    checklistSummary: summary || (checklistValue === undefined ? prior?.checklistSummary : undefined),
    checklistAnswers: parseChecklistAnswers(item.checklistAnswers) ?? prior?.checklistAnswers,
  };
  const description = clean(structured.description);
  const checklist = clean(structured.checklistSummary) || clean(typeof structured.checklist === "string" ? structured.checklist : structured.checklist?.summary);
  const evidence = [clean(structured.notes), checklist ? `Checklist: ${checklist}` : ""].filter(Boolean);
  let newDescription = description;
  for (const entry of evidence) {
    if (!`\n\n${newDescription}\n\n`.includes(`\n\n${entry}\n\n`)) {
      newDescription = [newDescription, entry].filter(Boolean).join("\n\n");
    }
  }
  return { structured, newDescription };
}

/**
 * The one line that sums up a read of the field file. "The job already matches" only when nothing was left out:
 * a file whose every item sits on a page this job does not have is not a match (tester report Plot #547).
 */
export function fieldSummaryLine(suggestions: number, notes: readonly string[]): string {
  if (suggestions > 0) return `${suggestions} change${suggestions === 1 ? "" : "s"} from the field. Nothing changes until you accept. Red lines go on the Field marks Layer.`;
  if (notes.length === 0) return "Nothing to change: the job already matches the field.";
  const offPage = notes.every((note) => note.includes("is on no page of this job"));
  return offPage
    ? `Nothing here can go into this job: ${notes.length === 1 ? "the item is" : `all ${notes.length} items are`} on pages it doesn't have. Import the walk into this job first, then import the field changes.`
    : `Nothing here can go into this job. ${notes.length === 1 ? "The item below is" : `The ${notes.length} items below are`} left out.`;
}

/**
 * What the file says of a device's Category, with the one it had. Survey says so itself when its crew picked another. A
 * walk says all it holds each time, so the job's own record tells; on a page this job sent, the device's Category here.
 */
function cameAgain(document: PlotDocument, item: InItem, page: InPage | undefined, device: Device, sourceApp: string | undefined, last: string | undefined): CameAgain[] {
  const { library } = item;
  if (sourceApp === "survey") return library?.was ? [{ device, library, was: libraryWords(library.was) }] : [];
  if (sourceApp !== "walkthru") return [];
  if (last || device.walkCategory) return [{ device, library, ...(last ? { was: last } : {}) }];
  const match = page?.ownSheet ? categoryMatch(document, library ?? {}) : undefined;
  const here = document.stencil.categories.find((one) => one.id === document.stencil.blocks.find((block) => block.id === device.blockId)?.categoryId);
  return match && match.by !== "word" && here ? [{ device, library, was: here.name }] : [];
}

/** Whether the walk has a device where it last had it: on the same page, within what counts as one spot there. */
function sameWalkSpot(last: WalkSent, item: InItem, page: InPage | undefined): boolean {
  if (!page || last.page !== walkPageKey(page) || last.x === undefined || last.y === undefined || !isFraction(item.position)) return false;
  return Math.hypot((item.position.x - last.x) * (page.widthPt || 612), (item.position.y - last.y) * (page.heightPt || 792)) <= SAME_SPOT_PT;
}

/** What an offer to add a found device says. */
const foundWords = (tag: string, block: string | undefined, sheet: string, kind: string, back = false): string =>
  block && back ? `Bring back ${tag || "a Device"} (${block}) on ${sheet}. You deleted it here`
    : block ? `Add ${tag || "a Device"} (${block}) the field found on ${sheet}`
    : `The field found ${tag || "a Device"} (${kind || "no Category"}) on ${sheet}. No Block in this job matches it, so add it by hand`;

/** The Devices deleted here for the field that it has again, by their ids. */
function broughtBack(document: PlotDocument, items: readonly InItem[]): Map<string, Device> {
  const out = new Map<string, Device>();
  if (!document.fieldRemoved?.length) return out;
  const here = new Set(document.devices.map(deviceSuiteId));
  for (const item of items) {
    if (!item.back) continue;
    const ownId = item.source?.app === "plot" ? clean(item.source.nativeId) : "";
    const suiteId = clean(item.suiteId);
    const kept = document.fieldRemoved.filter((one) => (ownId ? one.id === ownId : deviceSuiteId(one) === suiteId && !here.has(suiteId)));
    const device = kept.length === 1 ? fieldRemovedDevice(document, kept[0]!.id) : undefined;
    if (device) out.set(device.id, device);
  }
  return out;
}

/**
 * What the field changed, as numbered suggestions. Nothing is written. `turns` is each Walkthru page's /Rotate by
 * page id (walkPageTurns), so a walk's spots read as its import placed them; a page left out is 0.
 */
export function fieldSuggestions(
  document: PlotDocument,
  pkg: FieldPackage,
  turns: ReadonlyMap<string, number> = new Map(),
  picks: FieldPicks = {},
  /** A walk sent again (walk-resend.ts) also follows a Node taken to another page. */
  options: { readonly acrossPages?: boolean } = {},
): { suggestions: FieldSuggestion[]; notes: string[]; choices: FieldChoice[]; /** The notes on devices whose new Category no Block here matches. */ noBlock: string[]; renamed: ReturnType<typeof categoryChanges>["renamed"] } {
  // The rest of the file is read as if these were back: what else the field changed on one is an offer of its own.
  const backs = pkg.sourceApp === "survey" ? broughtBack(document, pkg.items ?? []) : new Map<string, Device>();
  if (backs.size) document = { ...document, devices: [...document.devices, ...backs.values()] };
  const sheets = allSheets(document);
  const pages = new Map((pkg.pages ?? []).map((page) => [clean(page.pageId), page]));
  // Keep every Device that shares a suite id so a copied Page never hides the original (#669).
  const bySuite = new Map<string, Device[]>();
  for (const device of document.devices) {
    const key = deviceSuiteId(device);
    const list = bySuite.get(key);
    if (list) list.push(device);
    else bySuite.set(key, [device]);
  }
  const out: FieldSuggestion[] = [];
  const notes: string[] = [];
  const choices: FieldChoice[] = [];
  const push = (s: Unnumbered) => out.push({ ...s, n: out.length + 1 } as FieldSuggestion);
  const sentAt = pkg.sourceApp === "survey" ? clean(pkg.exportedAt) : "";
  const usedWalkIds = new Set<string>();
  const deletedHere = new Set(pkg.sourceApp === "survey" ? document.fieldGone : []);
  const stayOut: string[] = [];
  const came: CameAgain[] = [];
  const foundKinds = new Map<number, string>();
  const deviceOf = new Map<string, Device>();
  const deviceOfMedia = new Map<string, Device | null>();
  const sheetById = new Map(sheets.map((one) => [one.id, one]));
  const places = new Map<string, string[]>();
  // A walk tells all it holds each time. What it says as it did last time is no news: the job may differ because the
  // designer or a field crew changed it since.
  const walkSent: ReadonlyMap<string, WalkSent> = pkg.sourceApp === "walkthru" ? walkMemory(document, clean(pkg.job?.suiteJobId)).devices : new Map();
  for (let item of pkg.items ?? []) {
    const page = pages.get(clean(item.pageId));
    const where = page ? onSheet(sheets, page, pkg.sourceApp, turns) : undefined;
    const sheet = where?.sheet;
    const walkthru = fromWalkthru(page, pkg.sourceApp);
    const rawId = clean(item.suiteId);
    const suiteId = walkthru ? distinctWalkSuiteId(rawId, item, usedWalkIds) : rawId;
    const matches = suiteId ? (bySuite.get(suiteId) ?? []) : [];
    // One the walk sent before was deleted here. It comes back with the Tag Plot gave it, unless another has it now.
    const before = matches.length === 0 ? walkSent.get(suiteId) : undefined;
    const given = before && clean(item.tag) === (before.tag ?? "") ? before.tagHere : undefined;
    const newTag = given && !document.devices.some((one) => one.name.toLowerCase() === given.toLowerCase()) ? given : clean(item.tag);
    if (matches.length === 0 && !item.back && (deletedHere.has(suiteId) || item.takenSeen)) {
      // `takenSeen` is on every device Survey had from this job.
      if (deletedHere.has(suiteId)) stayOut.push(nameOf(document, item));
      else notes.push(`${nameOf(document, item)} is not in this job now, so its field changes are left out.`);
      for (const id of item.mediaIds ?? []) if (!deviceOfMedia.has(clean(id))) deviceOfMedia.set(clean(id), null);
      continue;
    }
    if (matches.length === 0) {
      if (!where || !isFraction(item.position)) {
        // Survey says only what changed, so a device deleted here comes back with no spot and no Tag.
        notes.push(where ? `${nameOf(document, item)} is not in this job now, so its field changes are left out.` : `${nameOf(document, item)} is on no page of this job, so it is left out.`);
        continue;
      }
      const { sheet } = where;
      const typeName = clean(item.library?.typeName);
      const typed = typicalForItem(document, item);
      const category = typeName ? undefined : categoryForLibrary(document, item.library ?? {});
      const block = blockForItem(document, item) ?? typed?.block ?? (category ? plainBlockOf(document, category, clean(item.library?.categoryName)) : undefined);
      const location = clean(item.location);
      const wing = clean(item.wing);
      const ownWing = wing && wing !== clean(sheet.wing) ? wing : "";
      const survey = pkg.sourceApp === "survey" ? surveyEvidence(item) : undefined;
      push({
        kind: "new",
        sheetId: sheet.id,
        at: where.toPlan(item.position),
        blockId: block?.id ?? null,
        ...(typed && block?.id === typed.block.id ? { typicalId: typed.typical.id } : {}),
        newTag,
        ...(suiteId ? { suiteId } : {}),
        ...(survey && (survey.newDescription || survey.structured.checklist || survey.structured.checklistAnswers) ? { evidence: survey.structured, description: survey.newDescription } : {}),
        ...(location ? { location } : {}),
        ...(ownWing ? { wing: ownWing } : {}),
        tag: newTag,
        ...takenFrom(item, sentAt, ["tag", "location", "wing", "notes", "description", "spot"]),
        sheet: drawingNumber(sheet.id),
        words: foundWords(newTag, block?.name, drawingNumber(sheet.id), libraryWords(item.library), Boolean(before)),
      });
      if (!block && item.library) foundKinds.set(out.length - 1, libraryWords(item.library));
      continue;
    }
    // A copy keeps the shared id, so Survey also says which Device it is by Plot's own id.
    const ownId = pkg.sourceApp === "survey" && item.source?.app === "plot" ? clean(item.source.nativeId) : "";
    let device = ownId ? matches.find((one) => one.id === ownId) : undefined;
    if (!device && ownId && item.copy) {
      notes.push(`${nameOf(document, item)} is not in this job now, so its field changes are left out.`);
      for (const id of item.mediaIds ?? []) if (!deviceOfMedia.has(clean(id))) deviceOfMedia.set(clean(id), null);
      continue;
    }
    if (device) {
      // Found.
    } else if (matches.length === 1) {
      device = matches[0];
    } else {
      // Narrow duplicate shared ids by the sheet the field file names; if still ambiguous, ask (#669).
      const onNamedSheet = sheet ? matches.filter((one) => one.placement.kind === "placed" && one.placement.sheetId === sheet.id) : [];
      if (onNamedSheet.length === 1) {
        device = onNamedSheet[0];
      } else {
        const pool = onNamedSheet.length > 1 ? onNamedSheet : matches;
        const pickKey = sheet ? `${suiteId}@${sheet.id}` : suiteId;
        const candidates: FieldCandidate[] = pool.map((one) => ({
          deviceId: one.id,
          tag: one.name,
          sheet: one.placement.kind === "placed" ? drawingNumber(one.placement.sheetId) : "Unplaced",
        }));
        const picked = clean(picks[pickKey]) || clean(picks[suiteId]);
        const chosen = picked ? pool.find((one) => one.id === picked || one.name === picked) : undefined;
        choices.push({
          pickKey,
          suiteId,
          label: `${newTag || "Field item"}${sheet ? ` on ${drawingNumber(sheet.id)}` : ""}`,
          candidates,
          ...(chosen ? { pickedDeviceId: chosen.id } : {}),
        });
        if (!chosen) {
          const names = candidates.map((c) => `${c.tag} on ${c.sheet}`).join(", ");
          push({
            kind: "ambiguous",
            pickKey,
            suiteId,
            candidates,
            ...(newTag ? { tag: newTag } : {}),
            ...(sheet ? { sheet: drawingNumber(sheet.id) } : {}),
            words: `More than one Block matches ${newTag || "this field item"} (${names}). Pick which one to update`,
          });
          continue;
        }
        device = chosen;
      }
    }
    if (!device) continue;
    if (item.walkSaid) item = withoutWalkWords(document, item, device);
    if (backs.delete(device.id) && device.placement.kind === "placed") {
      const { sheetId, xIn, yIn } = device.placement;
      push({
        kind: "new", bringBack: device.id, sheetId, at: { xIn, yIn }, blockId: device.blockId, newTag: device.name, ...(suiteId ? { suiteId } : {}), tag: device.name, sheet: drawingNumber(sheetId),
        words: `Bring back ${device.name} (${document.stencil.blocks.find((one) => one.id === device.blockId)!.name}) on ${drawingNumber(sheetId)}: the field has it again`,
      });
    }
    if (suiteId && !deviceOf.has(suiteId)) deviceOf.set(suiteId, device);
    came.push(...cameAgain(document, item, page, device, pkg.sourceApp, walkSent.get(suiteId)?.category));
    for (const id of item.mediaIds ?? []) deviceOfMedia.set(clean(id), device);
    const leftIt = new Set(pkg.sourceApp === "survey" && Array.isArray(item.mediaOff) ? item.mediaOff.map(clean) : []);
    const takeOff = (device.jobAttachments ?? []).filter((entry) => leftIt.has(entry.mediaId));
    if (takeOff.length) push({ kind: "photos", deviceId: device.id, attachments: [], takeOff: takeOff.map((entry) => entry.mediaId), tag: device.name, ...(device.placement.kind === "placed" ? { sheet: drawingNumber(device.placement.sheetId) } : {}), words: `Take ${mediaWords(takeOff)} off ${device.name}` });
    const last = walkSent.get(suiteId)?.page === undefined ? undefined : walkSent.get(suiteId);
    if (last ? !sameWalkSpot(last, item, page) : isNews(item, device, "spot")) moveOf(device, where, item, (one) => push({ ...one, ...takenFrom(item, sentAt, ["spot"]) }), notes, walkthru, pkg.sourceApp, document.printPaper === "ansiB" ? CANVAS_TO_11X17 : 1, options.acrossPages === true, pageName(pages.get(clean(item.pageId)), clean(item.pageId)));
    if (newTag && newTag !== device.name && newTag !== last?.tag && isNews(item, device, "tag")) push({ kind: "tag", deviceId: device.id, newTag, tag: device.name, ...takenFrom(item, sentAt, ["tag"]), words: `Retag ${device.name} as ${newTag}` });
    if (pkg.sourceApp === "survey" || pkg.sourceApp === "walkthru") {
      const { structured, newDescription } = surveyEvidence(last ? { ...item, was: { notes: last.note ?? "", answers: {} } } : evidenceSince(item, device), device);
      // A suggestion only when the field changed what the Device says: its Description or its checklist. Words that
      // come back as Plot sent them are no change (KAL-958).
      const checklistOf = (evidence?: FieldEvidence) => JSON.stringify([evidence?.checklist ?? null, evidence?.checklistSummary ?? null, evidence?.checklistAnswers ?? null]);
      const sent = Boolean(clean(item.description) || evidenceNotes(item.notes) || item.checklist || clean(item.checklistSummary) || parseChecklistAnswers(item.checklistAnswers) || item.was || last?.note);
      if (sent && (newDescription !== (device.description ?? "") || checklistOf(structured) !== checklistOf(device.fieldEvidence))) {
        push({ kind: "description", deviceId: device.id, newDescription, evidence: structured, tag: device.name, ...takenFrom(item, sentAt, ["notes", "description"]),
          words: `${device.name}'s field notes and description: "${device.description || "blank"}" to "${newDescription}"` });
      }
    }
    const newLocation = clean(item.location);
    const was = clean(locationOf(device, document as never));
    const newWing = clean(item.wing);
    const home = device.placement.kind === "placed" ? sheetById.get(device.placement.sheetId) : undefined;
    if (pkg.sourceApp === "survey" && (newWing ? newWing !== clean(device.wing ?? home?.wing) : item.wing === null && clean(device.wing)) && isNews(item, device, "wing")) {
      push({ kind: "wing", deviceId: device.id, newWing, tag: device.name, ...takenFrom(item, sentAt, ["wing"]), words: `${device.name}'s Wing: "${clean(device.wing ?? home?.wing) || "blank"}" to "${newWing || "blank"}"` });
    }
    if (pkg.sourceApp === "survey" && home) notePlace(home, device, item, places);
    // A panel in a closet prints its closet, whatever its own Location says. Once taken, the field's room isn't offered
    // again at each send, and the row says why the sheets still name the closet.
    const closet = gearClosetName(document as unknown as WallFieldHost, device);
    if ((newLocation || item.location === null) && newLocation !== was && newLocation !== last?.location && isNews(item, device, "location") && !(closet && newLocation === clean(deviceField(device, "location")))) {
      const stays = closet && newLocation && !closetNamed(document, newLocation) ? `. The sheets name its closet, ${closet}, until you move it to another closet` : "";
      push({ kind: "location", deviceId: device.id, newLocation, tag: device.name, ...takenFrom(item, sentAt, ["location"]), words: `${device.name}'s Location: "${was || "blank"}" to "${newLocation || "blank"}"${stays}` });
    }
  }
  const kinds = categoryChanges(document, came);
  // A Category that only has a new name keeps its Block, so a new device under that name takes it too.
  for (const [index, kind] of foundKinds) {
    const found = out[index]!;
    const block = document.stencil.blocks.find((one) => one.id === kinds.renamed.get(kind)?.blockId);
    if (block && found.kind === "new") out[index] = { ...found, blockId: block.id, words: foundWords(found.newTag, block.name, found.sheet ?? "", kind) };
  }
  const noBlock: string[] = [];
  for (const { device } of came) {
    const change = kinds.changes.get(device.id);
    if (!change) continue;
    const block = document.stencil.blocks.find((one) => one.id === change.blockId);
    if (!block) {
      noBlock.push(`${device.name} is "${change.now}" ${pkg.sourceApp === "survey" ? "in Survey" : "in the walk"} now. No Block in this job matches that, so change its Block by hand.`);
      continue;
    }
    const from = document.stencil.blocks.find((one) => one.id === device.blockId)?.name ?? "its Block";
    push({
      kind: "block", deviceId: device.id, blockId: block.id, ...(change.typicalId ? { typicalId: change.typicalId } : {}), ...(change.mine ? { mine: true } : {}),
      ...(pkg.sourceApp === "walkthru" ? { walkCategory: change.now.split(",")[0]!.trim() } : {}), tag: device.name,
      words: `Change ${device.name} from ${from} to ${block.id === device.blockId || change.typicalId ? change.now : block.name}`,
    });
  }
  notes.push(...noBlock);
  if (stayOut.length) notes.push(stayOut.length > 3 ? `You deleted ${stayOut.length} Devices the field still has, so they stay out.`
    : `You deleted ${stayOut.length === 1 ? stayOut[0] : `${stayOut.slice(0, -1).join(", ")} and ${stayOut.at(-1)}`} here, so ${stayOut.length === 1 ? "it stays" : "they stay"} out.`);
  const newPlans = pkg.sourceApp === "survey" ? sheets.filter((sheet) => (pkg.pages ?? []).some((page) => page.ownPlan === true && sheetOfPage(sheets, page, pkg.sourceApp) === sheet)) : [];
  if (newPlans.length) {
    const names = newPlans.map((sheet) => drawingNumber(sheet.id));
    notes.push(newPlans.length === 1 ? `The field put a new plan on ${names[0]} in Survey. It stays there, so ask them for the PDF.`
      : `The field put new plans on ${names.slice(0, -1).join(", ")} and ${names.at(-1)} in Survey. They stay there, so ask them for the PDFs.`);
  }
  for (const { suiteId, device: own, media } of fieldMedia(pkg, bySuite, deviceOfMedia, notes)) {
    const words = mediaWords(media);
    // A copy made here keeps the shared id: the photo is for the one its item names, else the first.
    const device = own ?? deviceOf.get(suiteId) ?? bySuite.get(suiteId)?.[0];
    const found = out.findIndex((one) => one.kind === "new" && one.suiteId === suiteId);
    if (device) {
      push({ kind: "photos", deviceId: device.id, attachments: media, tag: device.name, ...(device.placement.kind === "placed" ? { sheet: drawingNumber(device.placement.sheetId) } : {}), words: `${words} on ${device.name}` });
    } else if (found >= 0) {
      const was = out[found]!;
      out[found] = { ...was, attachments: media, words: `${was.words}. It comes with ${words}` } as FieldSuggestion;
    } else {
      const item = (pkg.items ?? []).find((one) => clean(one.suiteId) === suiteId);
      notes.push(`${nameOf(document, item ?? { suiteId })} is not in this job, so its ${words.replace(/^1 /, "")} ${media.length === 1 ? "is" : "are"} left out.`);
    }
  }
  for (const [said, tags] of places) {
    const named = tags.length > 5 ? `${tags.slice(0, 5).join(", ")} and ${tags.length - 5} more` : tags.join(", ");
    notes.push(`${named}: ${said}`);
  }
  if (pkg.sourceApp === "survey" && pkg.job?.suiteJobId === document.project.id && Array.isArray(pkg.removed)) {
    const back = new Set((pkg.items ?? []).map((item) => clean(item.suiteId)));
    for (const gone of pkg.removed) {
      const suiteId = clean(gone?.suiteId);
      const ownId = clean(gone?.nativeId);
      if (!suiteId || back.has(ownId || suiteId)) continue;
      back.add(ownId || suiteId);
      const page = pages.get(clean(gone.pageId));
      const sheet = page ? sheetOfPage(sheets, page, pkg.sourceApp) : undefined;
      const all = bySuite.get(suiteId) ?? [];
      // A copy keeps the shared id: only the one on the Sheet the field had it on is meant.
      const here = ownId ? all.filter((one) => one.id === ownId)
        : all.length === 1 ? all : all.filter((one) => one.placement.kind === "placed" && one.placement.sheetId === sheet?.id);
      const device = here.length === 1 ? here[0]! : undefined;
      if (!device || device.status === "remove") continue;
      const on = device.placement.kind === "placed" ? drawingNumber(device.placement.sheetId) : "";
      push({ kind: "remove", deviceId: device.id, tag: device.name, ...(on ? { sheet: on } : {}), words: `Delete ${device.name}${on ? ` from ${on}` : ""}: the field deleted it` });
    }
  }
  const presentMarks = new Set<string>();
  const seenMarks = new Set<string>();
  const reworded = new Map<string, Unnumbered>();
  for (const raw of inkInOnePiece(pkg.annotations ?? [])) {
    const mark = raw as KvjobMarkup;
    if (mark?.kind !== "markup") continue;
    const print = clean((mark as LookedMarkup).print);
    let words: { readonly id: string; readonly facts: FieldFacts; readonly said: string } | undefined;
    const offer = (whole: Unnumbered) => {
      const parts = whole.kind === "redline-update" && existing && !existing.sticky && !note && sheet ? changedParts(sheet, existing, mark as LookedMarkup) : undefined;
      // What the designer or a newer walk changed stays, and the job file still says so: `drawn` is the mark as the field has it.
      const kept = parts && whole.kind === "redline-update" ? withFieldParts(existing!, whole.shape, parts) : undefined;
      const one = kept && whole.kind === "redline-update" ? { ...whole, shape: kept, ...(markChangedHere(sheet!, existing!) || looksOther(whole.shape, kept) ? { drawn: whole.shape } : {}) } : whole;
      const named = print && sentAt ? { ...one, markTaken: { said: print, at: sentAt } } : one;
      if (named.kind === "redline") return push(sentAt ? { ...named, factsAt: sentAt } : named);
      if (named.kind !== "redline-update" || words?.id !== named.shape.id) return push(named);
      reworded.delete(named.shape.id);
      push({ ...named, shape: withMarkFacts(named.shape, words.facts), words: `${named.words}, ${words.said}`, ...(sentAt ? { factsAt: sentAt } : {}) });
    };
    // A Note or a Subject the field wrote goes with the mark's own offer, or as one of its own when nothing else changed.
    const ask = (on: Sheet, shape: Shape, what: string) => {
      const news = pkg.sourceApp === "survey" && clean(mark.id) ? newFacts(on, shape, mark as LookedMarkup) : null;
      if (!news) return;
      words = { id: shape.id, ...news };
      reworded.set(shape.id, { kind: "redline-update", sheetId: on.id, shape: withMarkFacts(shape, news.facts), sheet: drawingNumber(on.id), words: `Edit ${what} on ${drawingNumber(on.id)}: ${news.said}`, wordsOnly: true, ...(sentAt ? { factsAt: sentAt } : {}) });
    };
    const page = pages.get(clean(mark.pageId));
    const where = page ? onSheet(sheets, page, pkg.sourceApp, turns) : undefined;
    const sheet = where?.sheet;
    const existing = sheet?.shapes.find((one) => cameAsMark(sheet, one) && (one.id === clean(mark.id) || one.id === fieldMarkId(mark)));
    const id = existing?.id ?? fieldMarkId(mark);
    const key = JSON.stringify([sheet?.id, id]);
    // A box drawn at an angle keeps its corners as a Polygon.
    const plain = !existing || existing.geom.kind === "polyline" || (mark as LookedMarkup).rotationDeg ? { ...mark, shape: markKind(mark as LookedMarkup) } : mark;
    const note = where ? stickyShape({ id, layerId: LAYER_FIELD_MARKS }, mark as LookedMarkup, where.toPlan) : null;
    const shape = note ?? (where && page ? markupShape(where.sheet, page, plain, id, where.toPlan) : null);
    const presentKey = JSON.stringify([clean(mark.pageId), clean(mark.id)]);
    presentMarks.add(presentKey);
    // A Hyperlink never comes back from Survey as a red line, so a file says nothing new about one.
    if (existing?.link && (mark.shape as string) === "link") continue;
    if (existing && sheet && isFieldPicture(sheet, existing)) {
      ask(sheet, existing, "picture");
      const moved = pkg.sourceApp === "survey" && !nothingNew(sheet, existing, mark as LookedMarkup) ? movedPicture(existing, mark as LookedMarkup, where!) : null;
      if (moved) offer({ kind: "redline-update", sheetId: sheet.id, shape: moved, sheet: drawingNumber(sheet.id), words: `Edit picture on ${drawingNumber(sheet.id)}` });
      continue;
    }
    if (!sheet || !shape) { notes.push(`A ${mark.shape ?? "mark"} on ${pageName(page, clean(mark.pageId)) || "no page"} can't be drawn in Plot, so it is left out.`); continue; }
    if (seenMarks.has(key)) continue;
    seenMarks.add(key);
    if (existing && (note || existing.sticky)) {
      // A sticky note's words are the mark itself. One an older Survey sent came here as a plain square, with no words.
      if (!note || pkg.sourceApp !== "survey" || (existing.sticky && nothingNew(sheet, existing, mark as LookedMarkup))) continue;
      const said = noteNews(existing, note, inPerPt(where!), changedParts(sheet, existing, mark as LookedMarkup));
      if (said) offer({ kind: "redline-update", sheetId: sheet.id, shape: said.shape, ...(markChangedHere(sheet, existing) ? { drawn: { ...existing, ...note } } : {}), sheet: drawingNumber(sheet.id), words: `Edit note on ${drawingNumber(sheet.id)}: ${said.words}` });
      continue;
    }
    if (existing) {
      ask(sheet, existing, "red line");
      if (pkg.sourceApp !== "survey" || !clean(mark.id) || nothingNew(sheet, existing, mark as LookedMarkup)) continue;
      const geometry = markupGeometry(existing.geom);
      if (!geometry) continue;
      const normalized = (point: Fraction) => ({ xIn: point.x, yIn: point.y });
      const before = markupShape(sheet, page!, { ...mark, ...geometry, points: geometry.points.map(where!.toPage), color: existing.stroke.color }, id, normalized);
      const after = markupShape(sheet, page!, plain, id, normalized);
      // A Text box can hold two colors, its words' and its border's, and Survey sends back one of them.
      const ink = existing.geom.kind === "text" || existing.geom.kind === "callout" ? existing.geom.ink : undefined;
      const recolored = ![existing.stroke.color, ink].some((color) => color?.toLowerCase() === shape.stroke.color.toLowerCase());
      const looked = fieldLook(shape, mark, where!);
      const styled = restyled(existing, mark as LookedMarkup, inPerPt(where!), looked);
      if ((mark as LookedMarkup).wordMark) {
        const { color } = shape.stroke;
        if (recolored) offer({ kind: "redline-update", sheetId: sheet.id, shape: { ...existing, stroke: { ...existing.stroke, color }, ...(existing.fill && existing.fill.kind !== "none" ? { fill: { ...existing.fill, color } } : {}) }, sheet: drawingNumber(sheet.id), words: `Edit red line on ${drawingNumber(sheet.id)}: ${(mark as LookedMarkup).wordMark}, its color` });
        continue;
      }
      if ((mark as LookedMarkup).style?.ink && looked.geom.kind === "polyline") {
        // Ink the eraser cut: all of its pieces, or none.
        const rings = (one: Shape["geom"]) => (one.kind === "polyline" ? [one.points, ...(one.holes ?? [])] : []);
        if (recolored || !sameRings(rings(existing.geom), rings(looked.geom), 2 * inPerPt(where!)) || Math.abs((looked.stroke.opacity ?? 1) - (existing.stroke.opacity ?? 1)) > 0.04) {
          const { fill: _fill, ...rest } = existing;
          offer({ kind: "redline-update", sheetId: sheet.id, shape: { ...rest, geom: looked.geom, stroke: looked.stroke, ...(looked.fill ? { fill: looked.fill } : {}) }, sheet: drawingNumber(sheet.id), words: `Edit red line on ${drawingNumber(sheet.id)}: pen` });
        }
        continue;
      }
      if (looked.geom.kind === "pen" && isErasedInk(existing)) {
        // The crew undid the eraser: the line comes back with its own width, and the cut ink's Fill goes.
        const { fill: _fill, ...rest } = existing;
        offer({ kind: "redline-update", sheetId: sheet.id, shape: { ...rest, geom: looked.geom, stroke: looked.stroke }, sheet: drawingNumber(sheet.id), words: `Edit red line on ${drawingNumber(sheet.id)}: pen` });
        continue;
      }
      const sized = looked.geom;
      const reworded = rewordedLook(existing, looked, inPerPt(where!));
      if (reworded) {
        offer({ kind: "redline-update", sheetId: sheet.id, shape: reworded, sheet: drawingNumber(sheet.id), words: `Edit red line on ${drawingNumber(sheet.id)}: ${mark.shape}, its look` });
        continue;
      }
      // A Text box with nothing drawn round it is kept closer to its words here, so its corner is a point or two off the field's.
      const wordsStay = existing.geom.kind === "text" && sized.kind === "text" && existing.geom.text === sized.text && (existing.turnDeg ?? 0) === (looked.turnDeg ?? 0)
        && Math.hypot(existing.geom.origin.xIn - sized.origin.xIn, existing.geom.origin.yIn - sized.origin.yIn) <= 2 * inPerPt(where!);
      if (before && after && !recolored && (wordsStay || sameMarkup(before.geom, after.geom))) {
        if (styled) offer({ kind: "redline-update", sheetId: sheet.id, shape: styled, sheet: drawingNumber(sheet.id), words: `Edit red line on ${drawingNumber(sheet.id)}: ${mark.shape}, its line or Fill` });
        continue;
      }
      let geom = shape.geom;
      if (geom.kind === "text" && sized.kind === "text") geom = { ...geom, origin: sized.origin, widthIn: sized.widthIn, heightIn: sized.heightIn };
      if (geom.kind === "callout" && sized.kind === "callout") geom = { ...geom, origin: sized.origin, widthIn: sized.widthIn, heightIn: sized.heightIn };
      // A line that moved keeps its ends and its bend, and ink its widths.
      if (["line", "arrow", "pen"].includes(geom.kind) && (mark as LookedMarkup).style) geom = looked.geom;
      if (geom.kind === "text" && existing.geom.kind === "text") {
        geom = { ...existing.geom, origin: geom.origin, text: geom.text, widthIn: geom.widthIn, heightIn: geom.heightIn };
      } else if (geom.kind === "callout" && existing.geom.kind === "callout") {
        const { knee: _previousKnee, ...previous } = existing.geom;
        geom = { ...previous, ...geom };
      }
      if (recolored && ink && geom.kind === "text") geom = { ...geom, ink: shape.stroke.color };
      const updated = { ...(styled ?? existing), geom, stroke: { ...(styled ?? existing).stroke, color: recolored && !(ink && geom.kind === "text") ? shape.stroke.color : existing.stroke.color } };
      const number = sheet.shapes.find((one) => one.id === `${existing.id}:reading`);
      const reading = number && measureShapes(updated, mark as LookedMarkup, inPerPt(where!))[1];
      offer({ kind: "redline-update", sheetId: sheet.id, shape: updated, ...(reading ? { reading: { ...number, geom: reading.geom } } : {}), sheet: drawingNumber(sheet.id), words: `Edit red line on ${drawingNumber(sheet.id)}: ${mark.shape}` });
      continue;
    }
    // A length the walk measured is a Dimension here, and Plot prints it on the page instead of sending it as a mark.
    const measured = sheet.shapes.find((one) => one.layerId === LAYER_FIELD_MARKS && one.geom.kind === "dimension"
      && (one.id === `field-mark-${clean((mark as LookedMarkup).walkMarkId)}` || sameEnds(one.geom, shape.geom)));
    if (measured?.geom.kind === "dimension") {
      ask(sheet, measured, "red line");
      if (nothingNew(sheet, measured, mark as LookedMarkup) || sameEnds(measured.geom, shape.geom)) continue;
      const [now] = measureShapes({ ...shape, id: measured.id }, mark as LookedMarkup, inPerPt(where!));
      if (now?.geom.kind !== "dimension") continue;
      offer({ kind: "redline-update", sheetId: sheet.id, shape: { ...measured, geom: { ...measured.geom, a: now.geom.a, b: now.geom.b, words: now.geom.words } }, sheet: drawingNumber(sheet.id), words: `Edit red line on ${drawingNumber(sheet.id)}: length, now ${now.geom.words}` });
      continue;
    }
    const who = clean(mark.author);
    const [drawn, reading] = note ? [note, undefined] : measureShapes(fieldLook(shape, mark, where), mark as LookedMarkup, inPerPt(where)) as [Shape, Shape?];
    // The designer took it and deleted it since: the field says nothing new.
    if (sameMarkDeletedHere(sheet, drawn)) continue;
    // The walk's own mark goes by the id the walk gave it.
    const { untouched, undone, walkMarkId } = mark as LookedMarkup;
    if ((untouched || undone) && wholeMarkDeletedHere(sheet, clean(walkMarkId) ? `field-mark-${clean(walkMarkId)}` : id)) continue;
    const said = clean(mark.text) || (drawn.geom.kind === "dimension" || reading ? clean((mark as LookedMarkup).reading) : "");
    offer({ kind: "redline", sheetId: sheet.id, shape: drawn, ...(reading ? { reading } : {}), sheet: drawingNumber(sheet.id), words: `${note ? "Note" : "Red line"} on ${drawingNumber(sheet.id)}${note ? "" : `: ${mark.shape}`}${said ? ` "${said}"` : ""}${who ? ` by ${who}` : ""}` });
  }
  for (const one of reworded.values()) push(one);
  if (pkg.sourceApp === "survey" && pkg.job?.suiteJobId === document.project.id && Array.isArray(pkg.annotations) && Array.isArray(pkg.inspectedMarkups)) {
    for (const inspected of pkg.inspectedMarkups) {
      const pageId = clean(inspected?.pageId);
      const id = clean(inspected?.id);
      if (!pageId || !id || presentMarks.has(JSON.stringify([pageId, id]))) continue;
      const page = pages.get(pageId);
      const sheet = page ? sheetOfPage(sheets, page, pkg.sourceApp) : undefined;
      if (!sheet?.shapes.some((shape) => shape.id === id && cameAsMark(sheet, shape) && !shape.link)) continue;
      const key = JSON.stringify([sheet.id, id]);
      if (seenMarks.has(key)) continue;
      seenMarks.add(key);
      const gone = sheet.shapes.find((shape) => shape.id === id)!;
      const what = isFieldPicture(sheet, gone) ? "picture" : gone.sticky ? "note" : "red line";
      push({ kind: "redline-remove", sheetId: sheet.id, shapeId: id, sheet: drawingNumber(sheet.id), words: `Delete ${what} on ${drawingNumber(sheet.id)}` });
    }
  }
  return { suggestions: out, notes, choices, noBlock, renamed: kinds.renamed };
}

/**
 * Whether the field says nothing new of how a mark looks. When its look was taken here after the job the file was made
 * on, that one counts: the same look again is no news, though the designer changed the mark since.
 */
function nothingNew(sheet: Sheet, shape: Shape, mark: LookedMarkup): boolean {
  if (mark.untouched) return true;
  const take = mark.takenSeen === undefined ? undefined : markTaken(sheet, shape.id);
  return take && take.at !== mark.takenSeen ? printTold(take.said).whole === printTold(mark.print).whole : Boolean(mark.undone);
}

/** A sticky note with what the field changed of it, and how to say it. Null when it looks and reads the same. */
function noteNews(here: Shape, came: Shape, inPerPt: number, changed: readonly string[] | undefined): { readonly shape: Shape; readonly words: string } | null {
  const may = (part: string): boolean => !changed || !here.sticky || changed.includes(part);
  const [was, now] = [geomBox(here.geom), geomBox(came.geom)];
  const paper = (one: Shape): string => (one.fill?.kind === "solid" ? one.fill.color.toLowerCase() : "");
  const moved = may("spot") && Math.hypot(was.xIn - now.xIn, was.yIn - now.yIn) + Math.hypot(was.widthIn - now.widthIn, was.heightIn - now.heightIn) > 2 * inPerPt;
  const painted = may("look") && (!here.sticky || paper(here) !== paper(came));
  const reworded = may("words") && (here.note ?? "") !== (came.note ?? "");
  const words = [reworded ? (came.note ? `now “${came.note}”` : "its words go") : "", painted && here.sticky ? "new color" : "", moved ? "moved" : ""].filter(Boolean).join(", ");
  if (!words) return null;
  const { note: _note, sticky: _sticky, ...rest } = here;
  const note = reworded ? came.note : here.note;
  return { words, shape: { ...rest, sticky: true, ...(moved ? { geom: came.geom } : {}), ...(painted ? { stroke: came.stroke, ...(came.fill ? { fill: came.fill } : {}) } : {}), ...(note ? { note } : {}) } };
}

/** Survey's print of a mark: the whole, and one for each part (spot, look, words) when that Survey tells them. */
function printTold(print: string | undefined): { readonly whole: string; readonly parts: readonly string[] } {
  const [whole = "", parts = ""] = (print ?? "").split("~");
  return { whole, parts: parts.split(".") };
}

/**
 * Which parts the field changed. When a look was taken here since that job, the parts that differ from that look: the
 * others are no news, though the designer changed them since. Without its parts the whole mark counts.
 */
function changedParts(sheet: Sheet, shape: Shape, mark: LookedMarkup): readonly string[] | undefined {
  const take = markTaken(sheet, shape.id);
  if (take && take.at !== mark.takenSeen) {
    const [was, now] = [printTold(take.said).parts, printTold(mark.print).parts];
    const changed = was.length === 3 && now.length === 3 ? ["spot", "look", "words"].filter((_part, at) => was[at] !== now[at]) : [];
    return changed.length ? changed : undefined;
  }
  return Array.isArray(mark.changedParts) && mark.changedParts.length ? mark.changedParts : undefined;
}

/** What the field wrote about a mark that is here: its new Note or Subject, and how to say it. Null when there is nothing new. */
function newFacts(sheet: Sheet, shape: Shape, mark: LookedMarkup): { readonly facts: FieldFacts; readonly said: string } | null {
  const before = factsTaken(sheet, shape.id);
  const said: string[] = [];
  const facts: { note?: string; subject?: string } = {};
  for (const [name, label] of [["note", "Note"], ["subject", "Subject"]] as const) {
    const now = clean(mark[name]);
    // An older Survey doesn't say what the field changed, and one that hasn't had the job since the last take can't know
    // of it. Then it is news only when it differs from what the field said last.
    const news = mark.changedFacts && !(before?.at && before.at !== mark.factsSeen) ? mark.changedFacts.includes(name) : before ? now !== (before[name] ?? "") : now !== "";
    if (!news || (withMarkFacts(shape, { [name]: now })[name] ?? "") === (shape[name] ?? "")) continue;
    facts[name] = now;
    said.push(now ? `its ${label} "${now.length > 60 ? `${now.slice(0, 60).trimEnd()}…` : now}"` : `its ${label} taken off`);
  }
  return said.length ? { facts, said: said.join(", ") } : null;
}

/** A Building or Floor changed in the field. Plot reads both off the Sheet, so it says what the field found and changes nothing. */
function notePlace(sheet: Sheet, device: Device, item: InItem, places: Map<string, string[]>): void {
  const at = device.placement.kind === "placed" ? floorAreaAt(sheet, device.placement) : undefined;
  const building = clean(item.building);
  const floor = clean(item.floor === undefined ? "" : String(item.floor));
  const wasFloor = at ? floorLabel(at.buildingFloor) : sheetFloorLabel(sheet);
  const said = [
    ...(building && building !== (clean(at?.building) || clean(sheet.building)) ? [`Building ${building}`] : []),
    ...(floor && floor !== wasFloor ? [`Floor ${floor}`] : []),
  ].join(", ");
  if (!said) return;
  const words = `the field says ${said}. Plot takes these from ${drawingNumber(sheet.id)}, so change them there if they are right.`;
  places.set(words, [...(places.get(words) ?? []), device.name]);
}

/** What to call an item in a note: its Tag, else the Tag its walk gave it here, else its Category and Location. */
function nameOf(document: PlotDocument, item: InItem): string {
  const sent = (document.walks ?? []).map((walk) => walk.devices[clean(item.suiteId)]).find((one) => one?.tagHere || one?.tag);
  const facts = [clean(item.library?.categoryName), clean(item.location)].filter(Boolean).join(", ");
  return clean(item.tag) || sent?.tagHere || sent?.tag || (facts ? `A device (${facts})` : "A device");
}

/** The media the field added, by device: only what that device does not have yet, read as an import of a walk reads it.
 * `deviceOfMedia` is null for a copy that is gone: its media is left out with it. */
function fieldMedia(pkg: FieldPackage, here: ReadonlyMap<string, readonly Device[]>, deviceOfMedia: ReadonlyMap<string, Device | null>, notes: string[]): { suiteId: string; device?: Device; media: JobAttachment[] }[] {
  if (!pkg.files || !Array.isArray(pkg.media)) return [];
  const itemOfMedia = new Map((pkg.items ?? []).flatMap((item) => (item.mediaIds ?? []).map((id) => [clean(id), clean(item.suiteId)] as const)));
  const fresh = pkg.media.filter((one) => one && typeof one === "object").map((one) => ({ one, id: clean(one.mediaId) || clean(one.id), suiteId: clean(one.suiteId) || itemOfMedia.get(clean(one.mediaId) || clean(one.id)) || "" }))
    .filter(({ id, suiteId }) => !(here.get(suiteId) ?? []).some((device) => device.jobAttachments?.some((entry) => entry.mediaId === id)));
  // Copies share a shared id, so each one's photos are its own only by the item that names them.
  const owners = new Map<string, { suiteId: string; device?: Device; tag: string; mediaIds: string[] }>();
  for (const { id, suiteId } of fresh) {
    const device = deviceOfMedia.get(id);
    if (!id || !suiteId || device === null) continue;
    const owner = owners.get(device?.id ?? suiteId) ?? { suiteId, ...(device ? { device } : {}), tag: (device ?? here.get(suiteId)?.[0])?.name ?? "", mediaIds: [] };
    owner.mediaIds.push(id);
    owners.set(device?.id ?? suiteId, owner);
  }
  const kept = collectMedia({ items: [...owners.values()], media: fresh.map(({ one }) => one), files: pkg.files }, notes);
  return [...owners.values()].flatMap(({ suiteId, device, mediaIds }) => {
    const media = newMedia((device ?? here.get(suiteId)?.[0])?.jobAttachments, mediaIds.flatMap((id) => kept.get(id) ?? []).filter((entry) => entry.bytesBase64));
    return media.length ? [{ suiteId, ...(device ? { device } : {}), media }] : [];
  });
}

/** Compare only properties that survive the package, in normalized page units. */
function sameMarkup(before: unknown, after: unknown): boolean {
  if (before === after) return true;
  if (typeof before === "number" && typeof after === "number") return Math.abs(before - after) <= 1e-4;
  if (!before || !after || typeof before !== "object" || typeof after !== "object") return false;
  const entries = Object.entries(before);
  const other = after as Record<string, unknown>;
  return entries.length === Object.keys(other).length && entries.every(([key, value]) => sameMarkup(value, other[key]));
}

type InkRing = readonly { readonly xIn: number; readonly yIn: number }[];
/** True when ink has the same pieces and holes in the same spots, to within `near` inches. */
function sameRings(before: readonly InkRing[], after: readonly InkRing[], near: number): boolean {
  return before.length === after.length && before.every((ring, index) => {
    const other = after[index]!;
    return ring.length === other.length && ring.every((point, at) => Math.hypot(point.xIn - other[at]!.xIn, point.yIn - other[at]!.yIn) <= near);
  });
}

/** True when a line runs between a Dimension's two ends, to within what no one can see. */
function sameEnds(dimension: Extract<Shape["geom"], { kind: "dimension" }>, line: Shape["geom"]): boolean {
  if (line.kind !== "line" && line.kind !== "arrow") return false;
  const near = (p: { xIn: number; yIn: number }, q: { xIn: number; yIn: number }) => Math.hypot(p.xIn - q.xIn, p.yIn - q.yIn) < 0.02;
  return (near(dimension.a, line.a) && near(dimension.b, line.b)) || (near(dimension.a, line.b) && near(dimension.b, line.a));
}

export function fieldMarkId(mark: KvjobMarkup): string {
  const id = clean(mark.id);
  return id.startsWith("field-mark-") ? id : `field-mark-${id || markKey(mark)}`;
}

/** A short stable key for a markup: its page, shape, points and words. */
function markKey(mark: KvjobMarkup): string {
  const text = JSON.stringify([mark.pageId, mark.shape, (Array.isArray(mark.points) ? mark.points.filter(isFraction) : []).map((p) => [Number(p.x).toFixed(5), Number(p.y).toFixed(5)]), mark.text ?? ""]);
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h.toString(36);
}

function moveOf(
  device: Device,
  where: OnSheet | undefined,
  item: InItem,
  push: (s: Unnumbered) => void,
  notes: string[],
  walkthru: boolean,
  sourceApp: string | undefined,
  /** Inches on the printed Page for one inch of the canvas: 11/24 on 11x17. */
  printShare: number,
  acrossPages: boolean,
  namedPage: string,
): void {
  const at = device.placement;
  if (at.kind !== "placed" || !isFraction(item.position)) return;
  if (!where) {
    if (!walkthru && namedPage) notes.push(`${device.name} moved to ${namedPage}, which is not in this job, so move it by hand.`);
    return;
  }
  const sheet = where.sheet;
  if (sheet.id !== at.sheetId) {
    if (walkthru && !acrossPages) return;
    // Offer a cross-sheet move when the target is a plan Page, or flag it for manual handling (#670).
    if (!holdsDevices(sheet)) {
      notes.push(`${device.name} moved to ${drawingNumber(sheet.id)} in the field, which is not a floor plan, so move it by hand.`);
      return;
    }
    push({
      kind: "move",
      deviceId: device.id,
      sheetId: sheet.id,
      fromSheetId: at.sheetId,
      at: where.toPlan(item.position),
      dxIn: 0,
      dyIn: 0,
      tag: device.name,
      sheet: drawingNumber(sheet.id),
      words: `Move ${device.name} from ${drawingNumber(at.sheetId)} to ${drawingNumber(sheet.id)}, where the field put it`,
    });
    return;
  }
  const vp = sheetViewports(sheet)[0]!;
  const to = where.toPlan(item.position);
  const a = planToPaper(vp, { xIn: at.xIn, yIn: at.yIn });
  const b = planToPaper(vp, to);
  const paperIn = Math.hypot(a.xIn - b.xIn, a.yIn - b.yIn);
  const { widthPt, heightPt } = where;
  if (widthPt > 0 && heightPt > 0) {
    const from = where.toPage({ xIn: at.xIn, yIn: at.yIn });
    const { x, y } = item.position;
    const dxPt = Math.abs(x - from.x) * widthPt;
    const dyPt = Math.abs(y - from.y) * heightPt;
    const movedPt = Math.hypot(dxPt, dyPt);
    if (movedPt === 0) return;
    const floatErrorPt = Number.EPSILON * Math.max(widthPt, heightPt);
    if (movedPt <= SAME_SPOT_PT + floatErrorPt) {
      // Survey rejects moves up to 1 pt before rounding the returned fractions.
      // Keep a rounded change when the original move could have cleared 1 pt.
      const rounded = x === Number(x.toFixed(SURVEY_SPOT_DECIMALS)) && y === Number(y.toFixed(SURVEY_SPOT_DECIMALS));
      const halfStep = 0.5 * 10 ** -SURVEY_SPOT_DECIMALS;
      const maxMovePt = Math.hypot(dxPt + halfStep * widthPt, dyPt + halfStep * heightPt);
      if (sourceApp !== "survey" || !rounded || maxMovePt <= SAME_SPOT_PT + floatErrorPt) return;
    }
  } else if (paperIn <= SAME_SPOT_FALLBACK_IN) {
    return;
  }
  push({ kind: "move", deviceId: device.id, sheetId: sheet.id, dxIn: to.xIn - at.xIn, dyIn: to.yIn - at.yIn, tag: device.name, sheet: drawingNumber(sheet.id), words: `Move ${device.name} ${(paperIn * printShare).toFixed(2)} in on the printed ${drawingNumber(sheet.id)}, where the field put it` });
}

/** A device's new media, and its first photo for the Photo field, as Import a walk keeps them. */
function withMedia(attachments: readonly JobAttachment[] | undefined): Pick<Extract<PlotAction, { type: "keepJobItemData" }>, "attachments" | "photo"> {
  if (!attachments?.length) return {};
  const photo = walkPhoto(attachments);
  return { attachments, ...(photo ? { photo } : {}) };
}

/** The picked suggestions as the job reads now; null when one of them is gone or different, so he looks again first. */
export function sameSuggestions(picked: readonly FieldSuggestion[], now: readonly FieldSuggestion[]): FieldSuggestion[] | null {
  const key = (s: FieldSuggestion): string => JSON.stringify({ ...s, n: 0 });
  const by = new Map(now.map((s) => [key(s), s]));
  const same = picked.map((s) => by.get(key(s)));
  return same.every((s): s is FieldSuggestion => s !== undefined) ? same : null;
}

/**
 * What Survey said, kept on the Device once it is taken (KAL-1055). The next send tells Survey, so a word or a spot
 * changed here after that is the newer one there, and the old one isn't offered back.
 */
function takenFrom(item: InItem, at: string, keys: readonly (keyof FieldTaken)[]): { taken?: FieldTaken } {
  if (!at) return {};
  const said = { tag: clean(item.tag), location: clean(item.location), wing: clean(item.wing), notes: evidenceNotes(item.notes), description: clean(item.description) };
  const byWalk = { location: item.walkSaid?.location, notes: item.walkSaid?.note } as Partial<Record<keyof typeof said, NonNullable<InItem["walkSaid"]>["note"]>>;
  const words = keys.flatMap((key) => {
    if (key === "spot") return [];
    const walk = byWalk[key];
    return [[key, { said: said[key], at, ...(walk?.id && walk.at && walk.said ? { walk: { id: walk.id, at: walk.at, said: walk.said } } : {}) }] as const];
  });
  const spot = keys.includes("spot") && isFraction(item.position) ? { spot: { x: item.position.x, y: item.position.y, at } } : {};
  return { taken: { ...Object.fromEntries(words), ...spot } };
}

/**
 * Whether what Survey says of this word is news here. The field's file is read against the last job it had, so once
 * something was taken here since, what was taken counts instead: the same word again says nothing, though the
 * designer changed it after, and a word put back is a change. Put back when nothing was taken, it is none.
 */
function isNews(item: InItem, device: Device, key: keyof FieldTaken): boolean {
  if (!seenOf(item)) return true;
  const take = takenSince(item, device, key);
  if (!take) return !item.undone?.includes(key);
  if ("said" in take) return clean(key === "notes" ? evidenceNotes(item.notes) : item[key as "tag"]) !== take.said;
  return !isFraction(item.position) || Math.hypot(item.position.x - take.x, item.position.y - take.y) > 1e-5;
}

/**
 * When each word was last taken here, as far as Survey knows. A device the field found comes whole, from Survey's own
 * marker, until Survey reads a job with it: nothing taken from it has been seen there yet.
 */
function seenOf(item: InItem): NonNullable<InItem["takenSeen"]> | undefined {
  return item.takenSeen ?? (item.source?.app === "survey" ? {} : undefined);
}

/** What was taken here of this word after the job the field's file was made on. */
function takenSince(item: InItem, device: Device, key: keyof FieldTaken): FieldTaken[keyof FieldTaken] {
  const seen = seenOf(item);
  const take = seen ? device.fieldTaken?.[key] : undefined;
  return take && take.at !== seen![key] ? take : undefined;
}

/**
 * The note this crew's new one stands in for. That is the one taken from it since, alone or among another crew's
 * lines. A note taken from another crew is none of theirs, so then it is what Plot sent.
 */
function noteBefore(was: NonNullable<InItem["was"]>, said: string, now: string, field: string): string | undefined {
  const told = (was.toldNotes ?? []).map((text) => clean(text));
  if (field === said || told.includes(said)) return said;
  const lines = new Set(now.split("\n").map((line) => line.trim()));
  return [...told].reverse().find((text) => text && text.split("\n").every((line) => lines.has(line.trim()))) ?? was.notes;
}

/** The field's words with what they were before it changed them: what was taken here since, else what Plot sent. */
function evidenceSince(item: InItem, device: Device): InItem {
  if (!seenOf(item)) return item;
  const notes = takenSince(item, device, "notes");
  if (!item.was && notes && "said" in notes && item.source?.app === "survey") item = { ...item, was: { notes: notes.said, answers: {} } };
  const { description, ...rest } = item;
  return {
    ...rest,
    ...(description !== undefined && isNews(item, device, "description") ? { description } : {}),
    ...(item.was && notes && "said" in notes ? { was: { ...item.was, notes: noteBefore(item.was, notes.said, clean(itemText(device).notes), evidenceNotes(item.notes)) } } : {}),
  };
}

/**
 * The field's item without what is only the walk's own word (KAL-1055). The walk can go straight to Survey as well as
 * come here. Once it came here that late or later, its word is known, and this job may have a newer one. When Survey
 * has the newer one, it takes the place of the walk's last one here.
 */
function withoutWalkWords(document: PlotDocument, item: InItem, device: Device): InItem {
  const { location, note } = item.walkSaid ?? {};
  const came = (one: typeof note) => document.walks?.find((walk) => walk.id === one?.id && one?.id && walk.sentAt);
  const says = (one: typeof note, key: "location" | "note") => clean(came(one)?.devices[clean(item.suiteId)]?.[key]);
  // A walk with nothing new in it isn't written down again, so the same word counts whatever its time.
  const known = (one: typeof note, key: "location" | "note") => Date.parse(came(one)?.sentAt ?? "") >= Date.parse(one?.at ?? "") || (Boolean(one?.said) && says(one, key) === one?.said);
  let out = item;
  if (location && known(location, "location") && clean(item.location) === location.said) {
    const { location: _known, ...rest } = out;
    out = rest;
  }
  // The crew's own note, written over the walk's, stands in for the walk's here too.
  if (note?.said && out.was) {
    const now = clean(itemText(device).notes);
    if (known(note, "note")) out = { ...out, was: { ...out.was, notes: note.said } };
    else if (now && now === says(note, "note")) out = { ...out, was: { ...out.was, notes: now } };
  }
  return out;
}

/** The desk actions that accept these suggestions, as one undo step. */
export function acceptActions(document: PlotDocument, accepted: readonly FieldSuggestion[]): PlotAction[] {
  const moves: PlotAction[] = [];
  const tagChanges: { readonly deviceId: string; readonly value: string }[] = [];
  const fieldEdits: PlotAction[] = [];
  const adds: PlotAction[] = [];
  const removes: PlotAction[] = [];
  const backs: PlotAction[] = [];
  // What else the field says of a Device it brought back waits when that Device is left out.
  const here = new Set([...document.devices.map((one) => one.id), ...accepted.flatMap((s) => (s.kind === "new" && s.bringBack ? [s.bringBack] : []))]);
  const marks = new Map<string, Shape[]>();
  const marksTaken: Record<string, FieldMarkTaken> = {};
  let factsAt = "";
  for (const s of accepted) {
    if (s.kind === "ambiguous") {
      throw new Error(`${s.words}.`);
    } else if ("deviceId" in s && !here.has(s.deviceId)) {
      continue;
    } else if (s.kind === "move") {
      if (s.fromSheetId && s.at) {
        moves.push({ type: "moveDevicesToSheet", sheetId: s.sheetId, deviceIds: [s.deviceId], at: s.at });
      } else {
        moves.push({ type: "moveDevices", sheetId: s.sheetId, deviceIds: [s.deviceId], dxIn: s.dxIn, dyIn: s.dyIn });
      }
    } else if (s.kind === "tag") {
      tagChanges.push({ deviceId: s.deviceId, value: s.newTag });
    } else if (s.kind === "location") {
      fieldEdits.push({ type: "editScheduleField", deviceId: s.deviceId, field: "location", value: s.newLocation });
    } else if (s.kind === "block") {
      fieldEdits.push({ type: "takeCategory", deviceIds: [s.deviceId], blockId: s.blockId, ...(s.typicalId ? { typicalId: s.typicalId } : {}), ...(s.walkCategory ? { walkCategory: s.walkCategory } : {}) });
    } else if (s.kind === "wing") {
      fieldEdits.push({ type: "setSuiteFields", deviceId: s.deviceId, wing: s.newWing });
    } else if (s.kind === "remove") {
      removes.push({ type: "deleteDevice", deviceId: s.deviceId, mode: "gap", byField: true });
    } else if (s.kind === "description") {
      fieldEdits.push(s.evidence
        ? { type: "keepJobItemData", key: s.deviceId, evidence: s.evidence, description: s.newDescription }
        : { type: "editScheduleField", deviceId: s.deviceId, field: "description", value: s.newDescription });
    } else if (s.kind === "new") {
      if (!s.blockId) throw new Error(`${s.words}.`);
      if (s.bringBack) {
        backs.push({ type: "restoreDevice", deviceId: s.bringBack });
        continue;
      }
      adds.push({
        type: "dropDevice",
        sheetId: s.sheetId,
        blockId: s.blockId,
        xIn: s.at.xIn,
        yIn: s.at.yIn,
        ...(s.typicalId ? { typicalId: s.typicalId } : {}),
        ...(s.newTag ? { tag: s.newTag } : {}),
        ...(s.suiteId ? { suiteId: s.suiteId } : {}),
        ...(s.location ? { location: s.location } : {}),
        ...(s.wing ? { wing: s.wing } : {}),
      });
      if (s.suiteId && (s.evidence || s.attachments)) adds.push({
        type: "keepJobItemData", key: s.suiteId, bySuite: true, evidence: s.evidence, description: s.description, ...withMedia(s.attachments),
      });
    } else if (s.kind === "photos") {
      const off = new Set(s.takeOff ?? []);
      const left = off.size ? walkPhoto((document.devices.find((one) => one.id === s.deviceId)?.jobAttachments ?? []).filter((entry) => !off.has(entry.mediaId))) : null;
      fieldEdits.push({ type: "keepJobItemData", key: s.deviceId, ...(off.size ? { takeOff: [...off], byField: true, ...(left ? { photo: left } : {}) } : withMedia(s.attachments)) });
    } else if (s.kind === "redline-update") {
      for (const shape of s.reading ? [s.shape, s.reading] : [s.shape]) fieldEdits.push({ type: "updateFieldMark", sheetId: s.sheetId, shape, ...(s.drawn && shape === s.shape ? { drawn: s.drawn } : {}), ...(s.factsAt && shape === s.shape ? { factsAt: s.factsAt } : {}), ...(s.wordsOnly ? { wordsOnly: true } : {}), ...(s.markTaken ? { taken: { [shape.id]: s.markTaken } } : {}) });
    } else if (s.kind === "redline-remove") {
      fieldEdits.push({ type: "deleteShapes", sheetId: s.sheetId, shapeIds: [s.shapeId], byField: true });
    } else {
      marks.set(s.sheetId, [...(marks.get(s.sheetId) ?? []), s.shape, ...("reading" in s && s.reading ? [s.reading] : [])]);
      if (s.markTaken) marksTaken[s.shape.id] = s.markTaken;
      if (s.factsAt) factsAt = s.factsAt;
    }
  }
  // Deletes go first: a Tag they free may be one the field gave another Device. The others keep their Tags.
  const actions: PlotAction[] = [...removes, ...backs, ...moves];
  if (tagChanges.length === 1) {
    actions.push({ type: "editScheduleField", deviceId: tagChanges[0]!.deviceId, field: "tag", value: tagChanges[0]!.value });
  } else if (tagChanges.length > 1) {
    // Apply accepted tag changes as one batch so two Devices can swap tags when the final set is unique (#673).
    actions.push({ type: "editScheduleField", deviceId: tagChanges[0]!.deviceId, field: "tag", value: tagChanges[0]!.value, batch: tagChanges });
  }
  actions.push(...fieldEdits, ...adds);
  for (const s of accepted) {
    if (!s.taken || ("deviceId" in s && !here.has(s.deviceId))) continue;
    if ("deviceId" in s) actions.push({ type: "setSuiteFields", deviceId: s.deviceId, fieldTaken: s.taken });
    else if (s.kind === "new" && s.suiteId) actions.push({ type: "setSuiteFields", suiteId: s.suiteId, fieldTaken: s.taken });
  }
  for (const [sheetId, shapes] of marks) {
    const taken = new Set(allSheets(document).find((sheet) => sheet.id === sheetId)?.shapes.map((shape) => shape.id) ?? []);
    const fresh = shapes.filter((shape) => {
      if (taken.has(shape.id)) return false;
      taken.add(shape.id);
      return true;
    });
    if (fresh.length) actions.push({ type: "addFieldMarks", sheetId, shapes: fresh, ...(fresh.some((shape) => marksTaken[shape.id]) ? { taken: marksTaken } : {}), ...(factsAt ? { factsAt } : {}) });
  }
  return actions;
}
