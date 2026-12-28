import type { PlotDocument } from "./model.ts";
import { isDeviceHidden } from "./layers.ts";
import { partSpotsOn } from "./part-spots.ts";
import { plural } from "./tables/spec.ts";
import { customKind, customPageOf } from "./tables/custom.ts";
import { drawingNumber, holdsDevices, type Sheet } from "./sheet.ts";
import { closetLabel, closetPlanOf } from "./closets.ts";
import { isFrontSheet } from "./front-sheets.ts";
import { legendRows, legendSymbolRows } from "./front-data.ts";
import { isRiserSheet, riserItemsForSheet } from "./riser/riser-sheets.ts";
import { diagramOnSheet, isSystemDiagramSheet } from "./system-page/diagram-sheets.ts";
import { isPhotoSheet, photoCardsOnSheet } from "./photo-page/photo-sheets.ts";
import type { DiagramHost, DiagramNode } from "./system-page/diagram-model.ts";
import { buildRiserModel } from "./riser/riser-model.ts";
import { isWirelessBackbone } from "./riser/riser-wireless.ts";
import { isGatewaySpec } from "./panel-layout/wireless.ts";
import { isDetailSheet, typicalSheetOf, typicalsOnDetailSheet } from "./detail-sheets.ts";
import { isEnclosureScheduleSheet, isWallFieldSheet, wallClosetKeysOnSheet } from "./wall-fields/sheets.ts";
import { closetsOf } from "./wall-fields/closets.ts";
import { boardRideOf, PANEL_SECTION, panelLayoutPages } from "./panel-sheets.ts";
import { SET_SCHEDULE_INFO, rowCount, setScheduleOf, type SetScheduleKind } from "./set-schedules/index.ts";
import { carriesPatching, printedTableOf, setScheduleBlocks, setScheduleKindOfSheet, setScheduleLayout, setSchedulePageOf, setScheduleRiders } from "./set-schedules/sheets.ts";
import { PAGE_PAD_IN } from "./set-schedules/layout.ts";
import { isPatchingSheet, patchingPageIndex, patchingPagesOf, patchingRowsOf, rowsOnPatchingSheet } from "./patching.ts";
import { jobPanels } from "./panel-layout/doors.ts";
import { deviceTypical } from "./view-cone-resolve.ts";
import { frontOf } from "./front-matter.ts";
import { addressLines, longDate } from "./front-layout-cover.ts";
import { sheetRevisions } from "./revisions.ts";
import type { OpenScheduleKind } from "./schedule.ts";

/**
 * What each generated page is made from, for the right panel's "Made by
 * Plot" card and the desk's double-click: one answer per page type, read off
 * the same model the page draws from (ux-architecture/generated-pages.md).
 * A Sheet he draws himself (a floor plan) gets a short "Your Sheet" card.
 */

/** Where a link or a double-click takes him. */
export type PageGo =
  | { readonly kind: "pane"; readonly pane: "closets" | "typicals" | "sheets" | "stencil"; readonly part?: "cables" }
  | { readonly kind: "sheet"; readonly sheetId: string }
  | { readonly kind: "closet"; readonly key: string }
  | { readonly kind: "typical"; readonly id: string }
  | { readonly kind: "device"; readonly id: string }
  | { readonly kind: "schedule"; readonly schedule: OpenScheduleKind; readonly deviceId?: string }
  /** A field in the right panel ("front-submittalNumber") or on the title block ("tb:site"). */
  | { readonly kind: "field"; readonly field: string }
  | { readonly kind: "legend"; readonly blockId: string };

export type PageLink = { readonly label: string; readonly words: string; readonly go?: PageGo };

export type PageRecipe =
  | "cover"
  | "legend"
  | "drawingList"
  | "riser"
  | "systemDiagram"
  | "photos"
  | "wallLayout"
  | "enclosureSchedule"
  | "boardSchedule"
  | "panelType"
  | "details"
  | "schedule"
  | "patching"
  | "plan"
  | "sheet";

export type PageSources = {
  readonly recipe: PageRecipe;
  /** Plot draws it; false for a Sheet he draws. */
  readonly generated: boolean;
  readonly heading: string;
  readonly lead: string;
  readonly from: readonly PageLink[];
  /** What a double-click on the page does, in one sentence. Blank when nothing. */
  readonly hint: string;
};

type SectionLike = PlotDocument["sections"][number];

function sectionOf(doc: PlotDocument, sheet: Sheet): SectionLike | undefined {
  return doc.sections.find((section) => section.sheets.some((one) => one.id === sheet.id));
}

// One plural for every count (tables/spec.ts): the noun takes the s, so "37 cable types", not "37 cables type" (UI audit 23).

function placedCount(doc: PlotDocument, only?: ReadonlySet<string>): { count: number; sheets: string[] } {
  const placed = doc.devices.filter((device) => device.placement.kind === "placed" && (!only || only.has(device.id)));
  const sheets = [...new Set(placed.flatMap((device) => (device.placement.kind === "placed" ? [drawingNumber(device.placement.sheetId)] : [])))].sort();
  return { count: placed.length, sheets };
}

const typicalCode = (typical: { family: string; number: number }): string => `${typical.family}${typical.number}`;
/** "Card Reader Door, Electric Strike": the subtitle says what it is; the title is often "Layout and Wiring". */
const typicalWords = (typical: { title: string; subtitle: string }): string => typical.subtitle.trim() || typical.title;

/** The panel page a Section H Sheet prints, or null. */
export function panelPageOf(doc: PlotDocument, sheet: Sheet): ReturnType<typeof panelLayoutPages>[number] | null {
  const section = sectionOf(doc, sheet);
  if (section?.letter !== PANEL_SECTION || sheet.kind !== "detail") return null;
  const index = section.sheets.filter((one) => one.kind === "detail").findIndex((one) => one.id === sheet.id);
  return panelLayoutPages(doc, (id) => typicalSheetOf(doc, id))[index] ?? null;
}

/** Which recipe drew this Sheet. */
export function pageRecipe(doc: PlotDocument, sheet: Sheet): PageRecipe {
  if (isFrontSheet(sheet)) return sheet.kind as "cover" | "legend" | "drawingList";
  if (isRiserSheet(sheet)) return "riser";
  if (isSystemDiagramSheet(sheet)) return "systemDiagram";
  if (isPhotoSheet(sheet)) return "photos";
  if (isPatchingSheet(sheet)) return "patching";
  if (setScheduleKindOfSheet(sheet)) return "schedule";
  if (isDetailSheet(sheet)) {
    if (isWallFieldSheet(sheet)) return isEnclosureScheduleSheet(doc, sheet) ? "enclosureSchedule" : "wallLayout";
    const panel = panelPageOf(doc, sheet);
    if (panel) return panel.kind === "schedule" ? "boardSchedule" : "panelType";
    if (typicalsOnDetailSheet(doc, sheet).length > 0) return "details";
  }
  return sheet.kind === "plan" ? "plan" : "sheet";
}

/** True when Plot draws this Sheet from the job: no Duplicate, a "Made by Plot" card. */
export function isGeneratedPage(doc: PlotDocument, sheet: Sheet): boolean {
  const recipe = pageRecipe(doc, sheet);
  return recipe !== "plan" && recipe !== "sheet";
}

const MADE = "Made by Plot";

function made(recipe: PageRecipe, lead: string, from: PageLink[], hint: string): PageSources {
  return { recipe, generated: true, heading: MADE, lead, from, hint };
}

function frontSources(doc: PlotDocument, recipe: "cover" | "legend" | "drawingList"): PageSources {
  if (recipe === "cover") {
    return made(recipe, "Plot fills the cover from the job.", [
      { label: "Project", words: doc.project.name || "No name yet", go: { kind: "field", field: "tb:projectName" } },
      { label: "Site", words: "Title block, on every Page", go: { kind: "field", field: "tb:site" } },
      { label: "Submittal", words: "Cover settings below", go: { kind: "field", field: "front-submittalNumber" } },
      { label: "Date", words: (doc.issues ?? []).length > 0 ? "The newest issue" : "Today, until you issue the set" },
    ], "Double-click a line on the page to change it.");
  }
  if (recipe === "legend") {
    const shown = legendRows(doc).filter((row) => !row.hidden).length;
    return made(recipe, "Plot lists what the set uses.", [
      { label: "Symbols", words: plural(shown, "kind"), go: { kind: "field", field: "front-legend" } },
      { label: "Cables", words: plural(doc.cableTypes.length, "cable type"), go: { kind: "pane", pane: "typicals", part: "cables" } },
      { label: "Typicals", words: plural(doc.typicals.length, "Typical"), go: { kind: "pane", pane: "typicals" } },
    ], "Double-click a symbol to find its row below.");
  }
  // Drafts (Sheet.inSet false, slice 19) have no row, so the count is the set's.
  const sheets = doc.sections.reduce((sum, section) => sum + section.sheets.filter((sheet) => sheet.inSet !== false).length, 0);
  const drafts = doc.sections.reduce((sum, section) => sum + section.sheets.filter((sheet) => sheet.inSet === false).length, 0);
  return made(recipe, "Plot lists every Page in the set.", [
    { label: "Pages", words: drafts ? `${plural(sheets, "Page")}, ${plural(drafts, "draft")}` : plural(sheets, "Page"), go: { kind: "pane", pane: "sheets" } },
    { label: "Revisions", words: (doc.issues ?? []).length > 0 ? plural((doc.issues ?? []).length, "issue") : "None yet" },
  ], "");
}

/** At most this many closet names in the row; more read as a count, as Backbones does (riser walk, Nov 14: Adelphi's 30 names filled the panel). */
const NAMED_CLOSETS = 4;

function riserSources(doc: PlotDocument, sheet: Sheet): PageSources {
  const plan = closetPlanOf(doc);
  // The closets this page draws, not every closet on the job: a campus page draws them all, a building page its own.
  const drawn = new Set(riserItemsForSheet(doc, sheet).flatMap((item) => (item.kind === "box" && item.trace?.kind === "closet" ? [item.trace.id] : [])));
  const shown = drawn.size > 0 ? plan.closets.filter((closet) => drawn.has(closet.id)) : plan.closets;
  const closetWords = shown.length === 0 ? "None yet" : shown.length > NAMED_CLOSETS ? plural(shown.length, "closet") : shown.map(closetLabel).join(", ");
  const model = buildRiserModel(doc);
  const devices = placedCount(doc, new Set(model.groups.flatMap((group) => group.deviceIds)));
  // Radio hops count beside the cabled runs (Paramus poles, job 44): "1 backbone, 2 wireless links".
  const wireless = model.backbones.filter(isWirelessBackbone).length;
  const runs = [plan.backbones.length ? plural(plan.backbones.length, "backbone") : "", wireless ? plural(wireless, "wireless link") : ""].filter(Boolean).join(", ");
  return made("riser", "Plot draws the riser from your closets and Blocks.", [
    { label: "Closets", words: closetWords, go: { kind: "pane", pane: "closets" } },
    { label: "Backbones", words: runs || "None yet", go: { kind: "pane", pane: "closets" } },
    { label: "Blocks", words: `${devices.count}${devices.sheets.length ? ` on ${devices.sheets.join(", ")}` : ""}` },
  ], "Double-click a closet to change it, or a cable run to select its Blocks.");
}

function diagramSources(doc: PlotDocument, sheet: Sheet): PageSources {
  const model = diagramOnSheet(doc as unknown as DiagramHost, sheet);
  const ids = (nodes: readonly DiagramNode[]): string[] => nodes.flatMap((node) => [...node.deviceIds, ...ids(node.children)]);
  const all = [...model.above, ...model.below, ...model.apart];
  const devices = placedCount(doc, new Set(ids(all)));
  const count = (nodes: readonly DiagramNode[]): number => nodes.reduce((sum, node) => sum + 1 + count(node.children), 0);
  return made("systemDiagram", "Plot draws the system diagram from the Blocks on the job.", [
    { label: "Blocks", words: `${devices.count}${devices.sheets.length ? ` on ${devices.sheets.join(", ")}` : ""}` },
    { label: "Groups", words: plural(count(all), "kind of Block") },
    { label: "Network", words: model.byOthers ? "By others" : "On this job", go: { kind: "pane", pane: "closets" } },
  ], "To move the symbols yourself, use Detach: the page becomes Annotations you can drag.");
}

/** The Patching Schedule's table to open, on the Sheet it rides (set-schedules/sheets.ts, `patchingRide`). */
function patchingLink(doc: PlotDocument, sheet: Sheet): PageLink[] {
  return carriesPatching(doc, sheet) ? [{ label: "Table", words: "Patching Schedule", go: { kind: "schedule", schedule: "patching" } }] : [];
}

function wallSources(doc: PlotDocument, sheet: Sheet, recipe: "wallLayout" | "enclosureSchedule"): PageSources {
  if (recipe === "enclosureSchedule") {
    const section = sectionOf(doc, sheet);
    const walls = (section?.sheets ?? []).filter((one) => isWallFieldSheet(one) && one.id !== sheet.id);
    // The Board Schedule's tables print under it when both fit (panel-sheets.ts); the card's box splits them (page-card.ts).
    const how = boardRideOf(doc) ? "Plot lists every box from the wall layouts, and every board and supply under them." : "Plot lists every box from the wall layouts.";
    // The short schedules that print under it open their own tables, as on any shared schedule Sheet.
    const riders: PageLink[] = [...setScheduleRiders(sheet).map((rider): PageLink => ({ label: "Table", words: SET_SCHEDULE_INFO[rider].title, go: { kind: "schedule", schedule: rider as OpenScheduleKind } })), ...patchingLink(doc, sheet)];
    return made(recipe, how, [...walls.map((one): PageLink => ({ label: drawingNumber(one.id), words: one.titleBlock.drawingTitle || one.name, go: { kind: "sheet", sheetId: one.id } })), ...riders], "");
  }
  const keys = wallClosetKeysOnSheet(doc, sheet);
  const closets = closetsOf(doc);
  const from: PageLink[] = keys.map((key) => {
    const closet = closets.find((one) => one.key === key);
    return { label: closet?.name ?? "Closet", words: closet ? `${plural(closet.field.length, "Block")} home here` : "", go: { kind: "closet", key } };
  });
  return made(recipe, "Plot lays out each closet from the Blocks that home there.", from, "Double-click a closet to change its wall, rack and gear.");
}

function panelSources(doc: PlotDocument, sheet: Sheet): PageSources {
  const page = panelPageOf(doc, sheet);
  if (!page) return sheetSources(doc, sheet);
  if (page.kind === "schedule") {
    const panels = jobPanels(doc);
    return made("boardSchedule", "Plot lists every board and supply on every panel.", panels.map((panel) => ({ label: "Panel", words: panel.tag, go: { kind: "device", id: panel.device.id } })), "");
  }
  const builds = page.type.builds;
  // A hub on a door port is not a door (job 171: "ACP-1-03, 4 doors" for four GWE hubs).
  const landed = (build: (typeof builds)[number]): string => {
    const hubs = build.landings.filter((l) => isGatewaySpec(l.door.wiring)).length;
    const doors = build.landings.length - hubs;
    return [doors ? plural(doors, "door") : "", hubs ? plural(hubs, "hub") : ""].filter(Boolean).join(", ") || plural(0, "door");
  };
  const from: PageLink[] = builds.map((build) => ({ label: "Panel", words: `${build.panel.tag}, ${landed(build)}`, go: { kind: "device", id: build.panel.device.id } }));
  const typicals = [...new Map(builds.flatMap((build) => build.landings.flatMap((landing) => (landing.door.typical ? [[landing.door.typical.id, landing.door.typical] as const] : [])))).values()];
  for (const typical of typicals) from.push({ label: "Typical", words: `${typicalCode(typical)} ${typicalWords(typical)}`.trim(), go: { kind: "typical", id: typical.id } });
  return made("panelType", "Plot builds the panel from the doors that land on it.", from, "Double-click a board or a door's row to open that Block.");
}

function detailSources(doc: PlotDocument, sheet: Sheet): PageSources {
  const from: PageLink[] = typicalsOnDetailSheet(doc, sheet).map((typical) => {
    const used = doc.devices.filter((device) => device.placement.kind === "placed" && deviceTypical(doc, device)?.id === typical.id).length;
    return { label: typicalCode(typical), words: `${typicalWords(typical)}${used ? `, ${plural(used, "Block")}` : ""}`, go: { kind: "typical", id: typical.id } };
  });
  return made("details", "Plot draws each Typical your Blocks use.", from, "Double-click a detail to open its Typical.");
}

function scheduleSources(doc: PlotDocument, sheet: Sheet, recipe: "schedule" | "patching"): PageSources {
  const kind = recipe === "patching" ? null : setScheduleKindOfSheet(sheet);
  const schedule: OpenScheduleKind = kind ?? "patching";
  const title = kind ? SET_SCHEDULE_INFO[kind].title : "Patching Schedule";
  // Short words that fit the panel at 1440 (UI audit 12, Left 6): a count, and the table's name to open.
  const rows = kind ? rowCount(setScheduleOf(doc, kind)) : patchingRowsOf(doc).length;
  // A schedule on two or more pages says this page's rows and the total ("25 of 41 Devices", UI audit 15).
  const pages = kind ? setScheduleLayout(doc, kind).pages.length : patchingPagesOf(doc).length;
  const here = pages < 2 ? rows : kind
    ? (setScheduleLayout(doc, kind).pages[Math.max(0, setSchedulePageOf(doc.sections, sheet))]?.lines ?? []).filter((line) => line.kind === "row" && (kind !== "clocks" || line.raw[0])).length
    : rowsOnPatchingSheet(doc, patchingPageIndex(sheet)).length;
  const total = plural(rows, kind ? SET_SCHEDULE_INFO[kind].unit : "Block");
  const words = pages < 2 ? total : `${here} of ${total}`;
  // The short schedules that share this Sheet (set-schedules/sheets.ts), each with its own table to open.
  const riders: PageLink[] = [...setScheduleRiders(sheet).map((rider): PageLink => ({ label: "Table", words: SET_SCHEDULE_INFO[rider].title, go: { kind: "schedule", schedule: rider as OpenScheduleKind } })), ...patchingLink(doc, sheet)];
  return made(recipe, riders.length > 0 ? "Plot fills these tables from your Blocks. Short ones share a Page." : "Plot fills the table from your Blocks.", [
    { label: "Rows", words },
    { label: "Table", words: title, go: { kind: "schedule", schedule } },
    ...riders,
  ], "Double-click a cell to change it. Double-click the title to open the table.");
}

function sheetSources(doc: PlotDocument, sheet: Sheet): PageSources {
  // A table he makes himself (slice 17): his words, in the schedule style.
  const custom = customPageOf(doc, sheet);
  if (custom) {
    const page = sheet.customPage ? `Page ${sheet.customPage.page} of ${custom.layout.pages.length}. ` : "";
    return {
      recipe: "sheet",
      generated: false,
      heading: "Your table",
      lead: `${page}You type or paste its rows. Plot prints them in the schedule style and adds a Page when they run long.`,
      from: [
        { label: "Rows", words: plural(custom.table.rows.length, "row") },
        { label: "Table", words: `Open ${custom.table.title}`, go: { kind: "schedule", schedule: customKind(custom.table.id) } },
      ],
      hint: "Double-click the table to open it in the grid.",
    };
  }
  if (!holdsDevices(sheet)) {
    return { recipe: sheet.kind === "plan" ? "plan" : "sheet", generated: false, heading: "Your Page", lead: "You draw this Page. Plot keeps what you put on it.", from: [], hint: "" };
  }
  const placedHere = doc.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id);
  const here = placedHere.length;
  // Blocks on a hidden Layer are still on the Page; say how many do not show.
  const hidden = placedHere.filter((device) => isDeviceHidden(sheet.layerStates, device)).length;
  const spots = partSpotsOn(doc.devices, sheet.id).length;
  return {
    recipe: "plan",
    generated: false,
    heading: "Your Page",
    lead: "You draw this plan. Plot reads its Blocks into the riser, schedules and details.",
    // A roof plan holds parts of Devices placed elsewhere (part-spots.ts: Black Horse Pike's donor antennas), not Blocks.
    from: [
      { label: "Blocks", words: here ? `${here} on this Page${hidden ? `, ${hidden} hidden` : ""}` : "None yet" },
      ...(spots > 0 ? [{ label: "Parts", words: `${plural(spots, "part")} of Blocks on other Pages` }] : []),
    ],
    hint: "Double-click the plan to work in it.",
  };
}

/** The "Made by Plot" card's facts for any Sheet. */
export function pageSources(doc: PlotDocument, sheet: Sheet): PageSources {
  const recipe = pageRecipe(doc, sheet);
  switch (recipe) {
    case "cover":
    case "legend":
    case "drawingList":
      return frontSources(doc, recipe);
    case "riser":
      return riserSources(doc, sheet);
    case "systemDiagram":
      return diagramSources(doc, sheet);
    case "photos":
      return made("photos", "Plot lays out this page from the photos on the Blocks.", [
        { label: "Photos", words: plural(photoCardsOnSheet(doc, sheet).length, "Block photo") },
      ], "Double-click a photo to pick its Block. Its photo and note are in the panel on the right.");
    case "wallLayout":
    case "enclosureSchedule":
      return wallSources(doc, sheet, recipe);
    case "boardSchedule":
    case "panelType":
      return panelSources(doc, sheet);
    case "details":
      return detailSources(doc, sheet);
    case "schedule":
    case "patching":
      return scheduleSources(doc, sheet, recipe);
    default:
      return sheetSources(doc, sheet);
  }
}

/**
 * The field a printed cover line comes from, so a double-click there opens
 * it: "tb:site" for a title block field, "front-…" for a Cover setting.
 */
export function coverFieldOf(doc: PlotDocument, sheet: Sheet, text: string): string | null {
  const words = text.trim();
  if (!words) return null;
  const block = sheet.titleBlock;
  for (const field of ["projectName", "site", "address", "systemsDescription"] as const) {
    if (block[field] && block[field].trim() === words) return `tb:${field}`;
  }
  // The cover prints the address on two lines, street then town (front-layout-cover.ts).
  if (addressLines(block.address).includes(words)) return "tb:address";
  const front = frontOf(doc);
  if (/^Submittal Number\b/i.test(words)) return "front-submittalNumber";
  if (/^Project Number\b/i.test(words)) return "front-jobNumber";
  if (front.basisLine && words.includes(front.basisLine)) return "front-basisLine";
  if (words === front.status || (front.customStatus && words === front.customStatus)) return "front-status";
  // The date and the revision come from the newest revision row, the firm's lines from the title block
  // (front-data.ts coverFacts): each opens where it is typed (test site walk, 2026-11-10: they opened nothing).
  const rows = sheetRevisions(sheet, doc.issues);
  const newest = rows.at(-1)?.row;
  if (newest && words === `Revision ${newest.number}`) return `tb:revision-${rows.length - 1}-number`;
  if (newest?.date.trim() && words === longDate(newest.date)) return `tb:revision-${rows.length - 1}-date`;
  if (block.companyPhone.trim() === words) return "tb:companyPhone";
  if (block.companySite.trim() === words) return "tb:companySite";
  if (words.length > 3 && block.companyAddress.includes(words)) return "tb:companyAddress";
  return null;
}

/** The Legend symbol row a printed name stands for (the first match only: Abbreviations repeat the words). */
export function legendBlockOf(doc: PlotDocument, text: string, taken: ReadonlySet<string>, lists: LegendLists = legendLists(doc)): string | null {
  const words = text.trim();
  const row = lists.rows.find((item) => !item.hidden && !taken.has(item.blockId) && (item.name === words || `${item.code} ${item.name}` === words));
  if (row) return row.blockId;
  // A row prints its symbol's words when they differ from the Block's name ("Fixed camera, interior (CD53)").
  return lists.symbolRows.find((item) => !taken.has(item.blockId) && item.name === words)?.blockId ?? null;
}

export type LegendLists = { readonly rows: ReturnType<typeof legendRows>; readonly symbolRows: ReturnType<typeof legendSymbolRows>["rows"] };

/**
 * The two lists `legendBlockOf` searches. A Legend page asks once per printed
 * line, so it reads them once and hands them in: built per line, they cost
 * 240 ms on the first visit to A02 (2026-10-21).
 */
export function legendLists(doc: PlotDocument): LegendLists {
  return { rows: legendRows(doc), symbolRows: legendSymbolRows(doc).rows };
}

/** One printed schedule row, Viewport inches, the Device it reads first, every Device behind it, and its number in the table (1 up). */
export type ScheduleRowHit = { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly deviceId: string; readonly deviceIds: readonly string[]; readonly row: number; readonly label: string; readonly kind: SetScheduleKind };

/** The rows a schedule Sheet prints, where they sit, and the Device behind each: its own schedule's, then those of the ones that share it. */
export function scheduleRowHits(doc: PlotDocument, sheet: Sheet): ScheduleRowHit[] {
  return setScheduleBlocks(doc, sheet).flatMap((block) => blockRowHits(doc, block.kind, block.page, block.y));
}

/** A whole printed schedule, title and column heads included, as one area. */
export type ScheduleTableHit = { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly kind: SetScheduleKind; readonly label: string };

/**
 * Each schedule a Sheet prints, as one area under its row hits: a double-click
 * on its title, a column head, a band or a row with no Device (a backbone, a
 * rack) opens the table. Those spots opened nothing (test site walk, 2026-11-10).
 */
export function scheduleTableHits(doc: PlotDocument, sheet: Sheet): ScheduleTableHit[] {
  return setScheduleBlocks(doc, sheet).flatMap((block) => {
    const layout = setScheduleLayout(doc, block.kind);
    const lines = layout.pages[block.page]?.lines ?? [];
    if (lines.length === 0) return [];
    const h = layout.top + layout.header.h + lines.reduce((sum, line) => sum + line.h, 0);
    return [{ x: PAGE_PAD_IN, y: block.y, w: layout.widths.reduce((sum, one) => sum + one, 0), h, kind: block.kind, label: SET_SCHEDULE_INFO[block.kind].title }];
  });
}

function blockRowHits(doc: PlotDocument, kind: SetScheduleKind, page: number, top: number): ScheduleRowHit[] {
  // The rows in the order the Page prints them: a print sort (schedule-placement.ts) put a row's hit on another row's Device.
  const table = printedTableOf(doc, kind);
  const layout = setScheduleLayout(doc, kind);
  // The table's lines in print order: a band per heading (when more than one group), the rows, the total.
  const flat: ({ deviceIds: readonly string[]; cells: readonly string[] } | null)[] = [];
  for (const group of table.groups) {
    if (group.heading && table.groups.length > 1) flat.push(null);
    flat.push(...group.rows);
  }
  if (flat.length === 0) return [];
  const numbers = new Map(flat.filter((row) => row !== null).map((row, index) => [row, index + 1] as const));
  const offset = layout.pages.slice(0, page).reduce((sum, one) => sum + one.lines.length, 0);
  const x = PAGE_PAD_IN;
  const w = layout.widths.reduce((sum, one) => sum + one, 0);
  let y = top + layout.top + layout.header.h;
  const out: ScheduleRowHit[] = [];
  (layout.pages[page]?.lines ?? []).forEach((line, index) => {
    const row = flat[offset + index];
    const deviceId = row?.deviceIds[0];
    if (line.kind === "row" && row && deviceId) out.push({ x, y, w, h: line.h, deviceId, deviceIds: row.deviceIds, row: numbers.get(row) ?? 0, label: row.cells.find((cell) => cell.trim()) ?? "", kind });
    y += line.h;
  });
  return out;
}

