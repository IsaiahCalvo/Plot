import type { PlanLineUp } from "./plan-line-up.ts";
import type { SheetLayerState } from "./layers.ts";
import type { LayerIsolation } from "./layer-isolate.ts";
import type { Marker, NotesFrame } from "./notes.ts";
import type { SheetTable } from "./sheet-table.ts";
import type { SheetView } from "./sheet-view.ts";
import type { Pathway } from "./pathways.ts";
import type { EnlargedPlan } from "./enlarged-plans.ts";
import type { Shape } from "./shapes.ts";
import type { GeneratedMark } from "./recipes/generated.ts";
import { EDC_ARCH_D_TEMPLATE, type PaperSize, type Template } from "./template.ts";
import { SHEET, sheetIn, sheetXIn, sheetYIn } from "./paper-tokens.ts";
import { scaleLabelOnPaper, scaleOfLabel } from "./scale.ts";
import { STRIP_HEIGHT_IN, STRIP_RIGHT_IN } from "../sheet/title-block-layout.ts";
import type { Underlay } from "./underlay.ts";
import type { CustomPage, CustomTable } from "./tables/custom.ts";
import type { HandLayout } from "./hand-gear.ts";
import type { FloorArea } from "./floor-areas.ts";
import { scaleOf } from "./hand-scale.ts";
import type { FieldMarksSeen } from "./field-mark-memory.ts";

export const AUTHORED_SHEET_KINDS = [
  "cover",
  "key",
  "legend",
  "drawingList",
  "plan",
  "typical",
  "detail",
  "schedule",
  "riser",
  // The System Diagram Plot draws from the job (system-page/diagram-sheets.ts), SE-011's SEC-D01.
  "diagram",
  // The Device photo pages Plot lays out from the job's photos (photo-page/photo-sheets.ts).
  "photos",
] as const;

export const EXCLUDED_SHEET_KINDS = ["transmittal", "cutSheet", "attachment"] as const;

export type AuthoredSheetKind = (typeof AUTHORED_SHEET_KINDS)[number];
export type ExcludedSheetKind = (typeof EXCLUDED_SHEET_KINDS)[number];
export type SheetKind = AuthoredSheetKind | ExcludedSheetKind;

export type RevisionRow = {
  readonly number: string;
  readonly date: string;
  readonly description: string;
  readonly by: string;
};

export type TitleBlock = {
  readonly systemsDescription: string;
  readonly projectName: string;
  readonly site: string;
  readonly address: string;
  readonly drawingTitle: string;
  /** The contractor whose set this is, on the first contact line. Eastern DataComm's prints its logo over it; any other prints its name there instead. */
  readonly companyName: string;
  readonly companyAddress: string;
  readonly companyPhone: string;
  readonly companySite: string;
  readonly legalLine: string;
  readonly forRecord: boolean;
  /** The word the stamp prints while `forRecord` is on: the set's status ("Submitted", "As Built"). Absent prints "For Record". */
  readonly stamp?: string;
  /**
   * Where the revision rows come from (BUILD-PLAN slice 14). "set": the set's
   * issues that list this Sheet, read at draw time; `revisions` then holds only
   * rows set by hand on this Sheet (a row that says something else, or one with
   * no issue). "hand", or absent: `revisions` is this Sheet's own copy, printed
   * as it is (a PLT from before whose rows could not be matched to its issues).
   */
  readonly revisionsFrom?: "set" | "hand";
  readonly revisions: readonly RevisionRow[];
};

export type Viewport = {
  readonly drawingScale: string | null;
  readonly underlay: Underlay | null;
};

export type SheetTemplate = {
  readonly id: string;
  readonly paper: PaperSize;
};

export type Sheet = {
  readonly id: string;
  readonly name: string;
  readonly kind: SheetKind;
  readonly template: SheetTemplate;
  readonly titleBlock: TitleBlock;
  readonly viewport: Viewport;
  readonly buildingFloor: number;
  /** The floor wording from a Walkthru page, kept alongside Plot's numeric floor. */
  readonly importedFloorLabel?: string;
  /** The building on a campus job ("Gym"). Absent on a one-building job. */
  readonly building?: string;
  /**
   * Parts of this plan that show another floor (or Building) than the Sheet's, as a source page with the
   * basement, first and second floors side by side (floor-areas.ts, KAL-717). Absent: the whole Sheet is one floor.
   */
  readonly floorAreas?: readonly FloorArea[];
  /** The Wing of the building this Sheet shows (KAL-584). A walk import sets it (suite-fields.ts). */
  readonly wing?: string;
  /** The page of another app this Sheet was made from, "walkthru:<page id>" (KAL-616), so a second import finds it. */
  readonly suitePage?: string;
  /** The name a job file has for this Page, once its id is another one (sheet-keys.ts). Absent: its id. */
  readonly suiteKey?: string;
  /** The marks Walkthru or Survey drew here, by Shape id, the ones deleted since too (field-mark-memory.ts). */
  readonly fieldMarks?: FieldMarksSeen;
  /** When the last file of field changes this Sheet took changes from was made (field-file-age.ts). */
  readonly fieldSentAt?: string;
  /**
   * True: this Sheet prints its own site and address, not the set's. One set
   * can cover several schools, page after page (Isaiah, 2026-10-02). Absent:
   * the Sheet follows the set. Systems stays shared either way.
   */
  readonly ownSite?: true;
  /**
   * The north arrow a floor plan prints in its title block (plan-furniture.ts): degrees
   * clockwise from straight up that north points, so it turns with a plan
   * placed off true north, or hidden. Absent: north straight up. `corner`
   * moves the key plan and the bar scale out of the lower right
   * corner, for a plan whose Devices or cones sit there (Davion B01); `shift` moves
   * them on from their corner by main view inches (right and down are plus),
   * kept on the drawing area. `unknown`: the job's sources give no north (a
   * Visio diagram over a raster plan, Manchester Phase 3 and the Rahway sets),
   * so the arrow stays off on purpose and the set check does not ask for one. `onPlan`: the plan under the Sheet
   * shows its own north arrow, so Plot's stays off and the set prints one, as EDC prints the plan's own (South River
   * ES design p.1 and p.2); the set check does not ask for Plot's.
   */
  readonly north?: { readonly deg: number; readonly hidden?: true; readonly unknown?: true; readonly onPlan?: true; readonly corner?: FurnitureCorner; readonly shift?: { readonly xIn: number; readonly yIn: number } };
  /**
   * A plan that is not drawn to scale (an evacuation plan, a hand sketch). It keeps its working scale, so cones
   * and cable lengths still measure, but the title block prints "NTS", the bar scale is left off and the Cable
   * Schedule marks its lengths approximate, as an AutoCAD set marks an NTS view (coordinator, 2026-11-10).
   */
  readonly notToScale?: true;
  /**
   * How this plan lines up with another plan of its building, pinned by the designer: a spot here and the same spot
   * there, each plan at its own scale (plan-line-up.ts, `sheet line-up`). Absent: plans line up only when they stack.
   */
  readonly lineUp?: PlanLineUp;
  /**
   * The picture under this plan Sheet is an elevation or a photo of a building front, not a floor plan (Harrington
   * Park, hub job 54: the survey's street photo). A cone has no meaning on it, so none is drawn and job check asks
   * for none, and the set check asks for no north arrow or bar scale. Devices still place, tag and cable.
   */
  readonly elevation?: true;
  /**
   * AutoCAD's Display Locked for the floor plan's main Viewport: a zoom or pan
   * inside it moves the whole Sheet, so what prints never changes. Unlocked
   * (absent), a zoom or pan inside the Viewport is what prints after he leaves.
   */
  readonly viewLocked?: true;
  /**
   * This Sheet's key plan is a picture he placed (the architect's own key plan, cut from his sheet), this
   * size in inches. Plot leaves its own key plan off and keeps a framed place of that size in the furniture,
   * titled KEY PLAN, with the bar scale beside it. Sheets cut from different drawings share no floor picture,
   * so Plot could only draw them as boxes in a row, which did not say where Area D is (Franklin B04, look 19).
   */
  readonly keyPlanOwn?: { readonly widthIn: number; readonly heightIn: number; /** The picture Shape that stands in the place, so placing another takes it away. */ readonly shapeId?: string };
  readonly notes: NotesFrame | null;
  readonly sheetTable: SheetTable | null;
  /**
   * On a schedule Sheet, or G's Enclosure Schedule: the short set schedules that share it, each under
   * the one above (set-schedules/sheets.ts). Absent when it prints its own alone.
   */
  readonly alsoSchedules?: readonly string[];
  readonly views: readonly SheetView[];
  readonly markers: readonly Marker[];
  readonly shapes: readonly Shape[];
  readonly layerStates: readonly SheetLayerState[];
  /** AutoCAD's LAYISO: the Layers kept and how the Sheet's Layers were before (layer-isolate.ts). Absent when none. */
  readonly layerIsolation?: LayerIsolation;
  /** Cable pathways (pathways.ts). Absent on a Sheet that has none, so old jobs read and save unchanged. */
  readonly pathways?: readonly Pathway[];
  /** Enlarged closet plans: zoomed frames on the same floor plan (enlarged-plans.ts). Absent when none. */
  readonly enlargedPlans?: readonly EnlargedPlan[];
  /**
   * On a page Plot draws: the recipe and the key of what it shows, and the title Plot wrote
   * (recipes/generated.ts). Absent on his own Sheets and in PLTs from before, which read unchanged.
   */
  readonly generated?: GeneratedMark;
  /**
   * A plain Sheet that was a page Plot drew, detached (slice 13): what it showed.
   * The recipe leaves that page to it and does not draw it again beside it.
   */
  readonly detachedFrom?: GeneratedMark;
  /**
   * The frame from before the 11x17 sizes (0.28 in margins), kept on an old
   * job's Sheet whose plan is bigger than the new frame, so nothing is cut or
   * shrunk (old-frame.ts, 2026-10-04). Absent: Schneider's frame.
   */
  readonly oldFrame?: true;
  /**
   * False: a draft he keeps in the job and on the desk, out of the issued set
   * (BUILD-PLAN slice 19, Revit's "Appears in Sheet List"). It has no Drawing
   * List row, no "Sheet N of M" place, and Issue skips it. Absent: in the set,
   * so every PLT from before opens with every Sheet in.
   */
  readonly inSet?: false;
  /**
   * A table he makes himself, printed in the schedule style (BUILD-PLAN slice
   * 17, tables/custom.ts). Absent on every other Sheet, so old PLTs read unchanged.
   */
  readonly customTable?: CustomTable;
  /** The second page and on of a long custom table: which table, which page. */
  readonly customPage?: CustomPage;
  /**
   * A wall or panel layout he draws himself from the Equipment Stencil
   * (BUILD-PLAN slice 18, hand-gear.ts). Absent on every other Sheet.
   */
  readonly handLayout?: HandLayout;
};

export const TITLE_BLOCK_TEXT_FIELDS = [
  "systemsDescription",
  "projectName",
  "site",
  "address",
  "drawingTitle",
  "companyName",
  "companyAddress",
  "companyPhone",
  "companySite",
  "legalLine",
] as const;

export type TitleBlockTextField = (typeof TITLE_BLOCK_TEXT_FIELDS)[number];
export type RevisionColumn = "number" | "date" | "description" | "by";

export type TitleBlockEdit =
  | { readonly field: TitleBlockTextField; readonly value: string }
  | { readonly field: "forRecord"; readonly value: boolean }
  | { readonly field: "revision"; readonly row: number; readonly column: RevisionColumn; readonly value: string }
  /** The whole revision list at once: add, delete or reorder from the Title block panel. */
  | { readonly field: "revisions"; readonly value: readonly RevisionRow[] };

export const REVISION_ROW_COUNT = 5;

/** The company line a job from before the field printed: Eastern DataComm's, as every set did. */
export const DEFAULT_COMPANY_NAME = "EASTERN DATACOMM, LLC";

/**
 * True when the title block is Eastern DataComm's, so it prints EDC's logo. Plot is sold to any
 * contractor; a set for another firm carried EDC's mark (KAL-612 set 6, jobs 03 and 04 gaps).
 * No name at all is a job from before the field, which was EDC's; an empty name is a set with no firm yet
 * (a Blank document, NO_COMPANY), which prints no one's mark.
 */
export function isEdcCompany(name: string | undefined): boolean {
  if (name === undefined) return true;
  return /\beastern\s*data\s*comm\b/i.test(name);
}

/** The title block's firm lines: name, address, phone, web site and legal line. */
export function companyFieldsOf(titleBlock: TitleBlock): Pick<TitleBlock, "companyName" | "companyAddress" | "companyPhone" | "companySite" | "legalLine"> {
  const { companyName, companyAddress, companyPhone, companySite, legalLine } = titleBlock;
  return { companyName, companyAddress, companyPhone, companySite, legalLine };
}

/** The firm's phone and web site on one line, with the dot between only when both are there. */
export function companyContactLine(phone: string, site: string): string {
  return [phone.trim(), site.trim()].filter(Boolean).join(" · ");
}

export function isAuthoredSheetKind(kind: SheetKind): kind is AuthoredSheetKind {
  return (AUTHORED_SHEET_KINDS as readonly string[]).includes(kind);
}

export function isSheetKind(value: unknown): value is SheetKind {
  return (
    typeof value === "string" &&
    ((AUTHORED_SHEET_KINDS as readonly string[]).includes(value) ||
      (EXCLUDED_SHEET_KINDS as readonly string[]).includes(value))
  );
}

export function emptyRevisionRow(): RevisionRow {
  return { number: "", date: "", description: "", by: "" };
}

export function emptyTitleBlock(input: {
  projectName: string;
  drawingTitle: string;
  template?: Template;
}): TitleBlock {
  const company = (input.template ?? EDC_ARCH_D_TEMPLATE).company;
  return {
    systemsDescription: "",
    projectName: input.projectName,
    site: "",
    address: "",
    drawingTitle: input.drawingTitle,
    companyName: company.titleName ?? DEFAULT_COMPANY_NAME,
    companyAddress: company.address,
    companyPhone: company.phone,
    companySite: company.site,
    legalLine: company.legalLine,
    forRecord: false,
    revisionsFrom: "set",
    revisions: Array.from({ length: REVISION_ROW_COUNT }, emptyRevisionRow),
  };
}

/** Title-block lines that read the same on every Sheet in a set. */
export const SET_WIDE_TITLE_FIELDS = [
  "systemsDescription",
  "site",
  "address",
  "companyName",
  "companyAddress",
  "companyPhone",
  "companySite",
  "legalLine",
] as const satisfies readonly TitleBlockTextField[];

/**
 * The Sheet a new one copies its set-wide lines from, so he types the site and
 * address once: the first Sheet with any of them filled, else the first Sheet.
 */
export function titleSourceSheet(document: PlotLike): Sheet | undefined {
  const sheets = authoredSheets(document).filter((sheet) => !sheet.ownSite);
  return sheets.find((sheet) => sheet.titleBlock.systemsDescription || sheet.titleBlock.site || sheet.titleBlock.address) ?? sheets[0];
}

/** A fresh title block with the set-wide lines taken from another Sheet's. */
export function withSetWideTitle(fresh: TitleBlock, from: TitleBlock | undefined): TitleBlock {
  if (!from) return fresh;
  const copied: Partial<Record<TitleBlockTextField, string>> = {};
  for (const field of SET_WIDE_TITLE_FIELDS) copied[field] = from[field];
  // The project name he typed in the title block is the set's too. A Sheet added later took the job's
  // file name instead, so Davion's set read "Davion Inc." on 18 Sheets and "Davion" on 12 (look pass 6, 2026-11-10).
  const projectName = from.projectName.trim() ? { projectName: from.projectName } : {};
  // The status stamp is the set's too, so a new Sheet stamps like the rest.
  return { ...fresh, ...copied, ...projectName, forRecord: from.forRecord, ...(from.stamp ? { stamp: from.stamp } : {}) };
}

/** The status word the strip prints in red beside REVISION; "" when the stamp is off. */
export function stampWord(titleBlock: Pick<TitleBlock, "forRecord" | "stamp">): string {
  return titleBlock.forRecord ? titleBlock.stamp?.trim() || "For Record" : "";
}

/** The title-block lines a Sheet can print its own of (`Sheet.ownSite`). */
export function isSiteField(field: string): field is "site" | "address" {
  return field === "site" || field === "address";
}

/** True for a title-block line he types once for the whole set (projectName rides along). */
export function isSetWideField(field: string): field is TitleBlockTextField {
  return field === "projectName" || (SET_WIDE_TITLE_FIELDS as readonly string[]).includes(field);
}

export function emptyViewport(): Viewport {
  return { drawingScale: null, underlay: null };
}

/**
 * The frame's margins at Schneider's sizes on 11x17 (2026-10-04, 11x17 is the
 * layout size): 54 pt at the left (the binding edge), 18 pt top and bottom,
 * the title block 8.8 pt right of the frame. In sheet inches, where 1 in is
 * 33 pt on 11x17 (`paper-tokens.ts`).
 */
export const VIEWPORT_MARGIN_IN = sheetYIn(SHEET.margin.top);
export const VIEWPORT_LEFT_IN = sheetXIn(SHEET.margin.left);
/** From the frame's right edge to the paper's right edge: the gap and the title block strip. */
export const TITLE_STRIP_DEPTH_IN = STRIP_RIGHT_IN + STRIP_HEIGHT_IN + sheetIn(SHEET.titleStrip.gapFromDrawing);

export function viewportBoxInches(sheet: Sheet): { x: number; y: number; w: number; h: number } {
  const paper = sheet.template.paper;
  // An old job's Sheet whose plan fills the old frame keeps that frame (old-frame.ts).
  if (sheet.oldFrame) return { x: 0.28, y: 0.28, w: paper.widthIn - 3.4, h: paper.heightIn - 0.56 };
  return {
    x: VIEWPORT_LEFT_IN,
    y: VIEWPORT_MARGIN_IN,
    w: paper.widthIn - TITLE_STRIP_DEPTH_IN - VIEWPORT_LEFT_IN,
    h: paper.heightIn - VIEWPORT_MARGIN_IN * 2,
  };
}

/**
 * The inside of a Viewport is an endless canvas (Isaiah, Nov 10: "these should be infinite canvases within the
 * viewports of every page"): a Device, Shape, Pathway, Marker or Dimension may sit anywhere, and the Viewport's
 * frame is the only crop, on the desk and in print. This far past the Viewport's own box (in) a point is a typed
 * slip, not a place: `--to 999,999` once put a Device where nobody could find it (bughunt 15).
 */
export const CANVAS_REACH_IN = 500;

/** True when a point is past the canvas's reach (or not a point at all). */
export function offCanvas(sheet: Sheet, xIn: number, yIn: number): boolean {
  const box = viewportBoxInches(sheet);
  return !(xIn >= -CANVAS_REACH_IN && yIn >= -CANVAS_REACH_IN && xIn <= box.w + CANVAS_REACH_IN && yIn <= box.h + CANVAS_REACH_IN);
}

export function sheetTemplateOf(template: Template = EDC_ARCH_D_TEMPLATE): SheetTemplate {
  return { id: template.id, paper: template.paper };
}

/**
 * The plan's scale: the Underlay page's calibrated scale first, else the
 * Sheet's own Drawing Scale. A plan he drew with walls and no Underlay still
 * has a scale, and the title block prints it, not NTS.
 *
 * The words are true on the paper the set prints on (2026-10-04): the scale
 * is worked out again from the plan's size on the page, so a plan that reads
 * 1/16" = 1'-0" on 11x17 says 1" = 7'-4" on Arch D, the same page 24/11 larger.
 */
export function drawingScaleLabel(sheet: Sheet, paper: "half" | "arch-d" = "half"): string {
  const underlay = sheet.viewport.underlay;
  const page = underlay?.source.page;
  const pageScale = underlay?.pageScales.find((scale) => scale.page === page);
  if (pageScale && pageScale.paperInPerWorldIn > 0 && Number.isFinite(pageScale.paperInPerWorldIn)) {
    return scaleLabelOnPaper(pageScale.paperInPerWorldIn, paper);
  }
  const stored = pageScale?.label.trim();
  if (stored) {
    return stored;
  }
  const scale = sheet.viewport.drawingScale?.trim();
  if (!scale) return "None";
  const ratio = scaleOfLabel(scale);
  return ratio === null ? scale : scaleLabelOnPaper(ratio, paper);
}

/**
 * What the title block prints for Drawing Scale. Drafting says "NTS" (not to
 * scale) for a plan with no scale. Every Sheet that is not a plan prints
 * "None", as every non-plan page of SE-011 does: front, riser, wall layouts,
 * panels, schedules and details (Schneider fidelity audit; it used to print
 * NTS on the riser and a blank on schedules, three words for one fact).
 */
export function titleBlockScaleLabel(sheet: Sheet, paper: "half" | "arch-d" = "half"): string {
  // A layout he draws himself is to scale (slice 18): its scale, true on the paper it prints on.
  if (sheet.handLayout) return scaleLabelOnPaper(scaleOf(sheet.handLayout.scale), paper);
  const front = sheet.kind === "cover" || sheet.kind === "legend" || sheet.kind === "drawingList";
  if (sheet.kind === "detail" || sheet.kind === "schedule" || sheet.kind === "riser" || sheet.kind === "diagram" || sheet.kind === "photos" || sheet.kind === "typical" || (front && !sheet.viewport.underlay)) {
    return "None";
  }
  if (sheet.notToScale && sheet.kind === "plan") return "NTS";
  const label = drawingScaleLabel(sheet, paper);
  // NTS is a floor plan's word (Section B); a system diagram or a plain Sheet elsewhere with no scale prints "None", as SE-011 D01 does (UI audit 2).
  if (label !== "None") return label;
  return /^B\d+$/.test(sheet.id) ? "NTS" : "None";
}

/**
 * The right panel's Scale hint. It names the word this Sheet prints with no
 * scale: NTS on a Section B floor plan, None everywhere else, as
 * `titleBlockScaleLabel` prints it (UI audit 3, item 5).
 */
export function scaleHint(sheet: Sheet): string {
  const fixed = sheet.kind === "detail" || sheet.kind === "schedule" || sheet.kind === "riser" || sheet.kind === "diagram" || sheet.kind === "photos" || sheet.kind === "typical";
  if (fixed) return "This page has no scale, so it prints None.";
  const unscaled = /^B\d+$/.test(sheet.id) ? "NTS" : "None";
  if (sheet.viewport.underlay) return `Calibrate sets this from two points on the floor plan. With no scale it prints ${unscaled}.`;
  return `Place a floor plan first. With no scale it prints ${unscaled}.`;
}

/** The Drawing Size the title block prints: the set's paper (11x17 when the set prints on it), else the template's, Arch D. */
export function drawingSizeLabel(sheet: Sheet, printPaper?: "archD" | "ansiB"): string {
  return printPaper === "ansiB" ? "11x17" : sheet.template.paper.name;
}



export type PlotLike = {
  readonly sections: readonly { readonly sheets: readonly Sheet[] }[];
};

export function allSheets(document: PlotLike): Sheet[] {
  return document.sections.flatMap((section) => [...section.sheets]);
}

export function authoredSheets(document: PlotLike): Sheet[] {
  return allSheets(document).filter((sheet) => isAuthoredSheetKind(sheet.kind));
}

/** True unless he took the Sheet out of the set (a draft). */
export function isInSet(sheet: Pick<Sheet, "inSet">): boolean {
  return sheet.inSet !== false;
}

/**
 * The Sheets of the issued set, in order: every authored Sheet he has not
 * taken out. The Drawing List, "Sheet N of M" and Issue read this one list.
 */
export function setSheets(document: PlotLike): Sheet[] {
  return authoredSheets(document).filter(isInSet);
}

/** What a draft's title block shows where "Sheet N of M" goes. */
export const DRAFT_SHEET_IN_SET = "Draft";

export function sheetInSet(document: PlotLike, sheetId: string): { index: number; total: number } | null {
  const authored = setSheets(document);
  const index = authored.findIndex((sheet) => sheet.id === sheetId);
  if (index < 0) {
    return null;
  }
  return { index: index + 1, total: authored.length };
}

export function formatSheetInSet(document: PlotLike, sheetId: string): string {
  const info = sheetInSet(document, sheetId);
  if (info) return `${info.index} of ${info.total}`;
  const sheet = authoredSheets(document).find((item) => item.id === sheetId);
  return sheet && !isInSet(sheet) ? DRAFT_SHEET_IN_SET : "";
}

/**
 * The Drawing Number as the firm's sets print it: Section letter and a two
 * digit number, B01, B02 (spec story 27, Schneider's sets). A Sheet's id is
 * that number; ids written before it was padded ("B1") read B01 here, so the
 * id itself never changes and every Device still finds its Sheet.
 */
export function drawingNumber(sheetId: string): string {
  const match = /^([A-Z]+)(\d)$/.exec(sheetId);
  return match ? `${match[1]}0${match[2]}` : sheetId;
}

/**
 * A Sheet that holds Devices: a floor plan, a Section B plan Sheet. The cover, the legend, a riser or system
 * diagram (Section C, also kind "plan"), a schedule and a detail Sheet hold none; a Device placed there
 * vanished from every plan (bughunt 9). The same test as isFloorPlanSheet in plan-furniture.ts.
 */
export function holdsDevices(sheet: Pick<Sheet, "id" | "kind">): boolean {
  return sheet.kind === "plan" && /^B\d+$/.test(sheet.id);
}

/** "B01", "B01 or B02", "B01, B02 or B03"; past eight, "B01, ..., B08 and 3 more". */
function orList(numbers: readonly string[]): string {
  if (numbers.length > 8) return `${numbers.slice(0, 8).join(", ")} and ${numbers.length - 8} more`;
  if (numbers.length <= 1) return numbers.join("");
  return `${numbers.slice(0, -1).join(", ")} or ${numbers[numbers.length - 1]}`;
}

/**
 * The refusal when Devices go to a Sheet that is not a floor plan, naming the job's floor plans:
 * "A01 is not a floor plan. Place Devices on B01 or B02."
 */
export function notAFloorPlanMessage(document: PlotLike, sheet: Pick<Sheet, "id">, verb: "Place" | "Move" | "Paste"): string {
  const plans = allSheets(document).filter(holdsDevices).map((one) => drawingNumber(one.id));
  const head = `${drawingNumber(sheet.id)} is not a floor plan.`;
  if (plans.length === 0) return `${head} This job has no floor plan yet, so add one first.`;
  return `${head} ${verb} Blocks ${verb === "Move" ? "to" : "on"} ${orList(plans)}.`;
}

export function findSheet(document: PlotLike, sheetId: string): Sheet | undefined {
  return allSheets(document).find((sheet) => sheet.id === sheetId);
}

/** A corner of a plan Sheet's drawing area the key plan and bar scale can stand in, other than the lower right. */
export type FurnitureCorner = "lower-left" | "upper-left" | "upper-right";
export const FURNITURE_CORNERS: readonly FurnitureCorner[] = ["lower-left", "upper-left", "upper-right"];
