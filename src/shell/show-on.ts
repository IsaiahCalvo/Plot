import type { PlotDocument } from "../document/model.ts";
import type { PlotSelection } from "../document/notes.ts";
import { selectionItems } from "../document/select.ts";
import { drawingNumber, findSheet } from "../document/sheet.ts";
import { outlineSelectors, refOfDevice, whereShownAll, type ShownKind, type ShownPlace } from "../document/where-shown.ts";
import { selection } from "./contracts.ts";
import { icon } from "./icons.ts";
import { pageGo } from "./page-card.ts";
import { panelAction, ppKit } from "./selection-panel.ts";
import { revealShown } from "../sheet/schedule-link.ts";
import { onMoreOpen, openMoreKey } from "./rail-more.ts";
import { paperPressOn, startAreaSelect } from "../sheet/area-select.ts";
import { pickFrameAt } from "../sheet/frame-pick.ts";
import { offerFirstPick } from "../sheet/first-pick.ts";

/**
 * Show on… (ux-architecture, slice 3). The Device card lists every page and
 * table that shows the pick (`whereShown`); a link opens the page and brings
 * the outlined item into view. The outline itself follows the one selection:
 * every page Plot draws outlines the picked Devices wherever they appear (a
 * riser group, a wall box, a panel port, a schedule row, a detail column),
 * from one style sheet that a split pane can adopt too (`showOnStyleSheet`).
 * A click on one of those spots picks its Device, so the card is the same
 * wherever he picked it.
 */

// Read at call time: selection-panel.ts imports this file, so its kit is not ready at load.
const esc = (value: string): string => ppKit.esc(value);

const KIND_WORD: Record<ShownKind, string> = {
  plan: "Plan",
  schedule: "Schedule",
  patching: "Patching",
  riser: "Riser",
  wall: "Wall",
  panel: "Panel",
  detail: "Detail",
  table: "Table",
};

/** The words after the page number: the page's name for a plan or a table, else where on the page. */
export function placeWords(place: ShownPlace): string {
  if (place.kind === "plan" || place.kind === "table") return place.title;
  return place.words || place.title;
}

/** The row's label: the kind of page, or a schedule's short name ("Access", "Cable"). */
export function placeLabel(place: ShownPlace): string {
  if (place.kind === "schedule") return place.title.split(" ")[0] ?? KIND_WORD.schedule;
  return KIND_WORD[place.kind];
}

/** The places the card last listed, for its clicks, and the job they came from. */
let listed: { document: PlotDocument; places: readonly ShownPlace[] } | null = null;

function linkRow(place: ShownPlace, index: number): string {
  const words = placeWords(place);
  const hint = place.sheetId ? `Open ${place.number} ${place.title}${place.kind === "plan" || !place.words ? "" : `: ${place.words}`}` : `Open the ${place.title}`;
  const num = place.number ? `<span class="so-num num">${esc(place.number)}</span>` : "";
  const main = `<button type="button" class="pp-static so-link" data-show-on="${index}" title="${esc(hint)}">${num}<span class="so-words">${esc(words)}</span></button>`;
  // Every row that is a table too carries the table button, a Table row as well (UI audit 5).
  const grid = place.table
    ? `<button type="button" class="pp-btn pp-btn-icon so-grid" data-show-table="${index}" title="Open the ${esc(place.title)} table" aria-label="Open the ${esc(place.title)} table">${icon("table", 14)}</button>`
    : "";
  return ppKit.row(placeLabel(place), `<div class="so-val">${main}${grid}</div>`, `data-show-kind="${place.kind}"`);
}

/**
 * The Show on section behind a More door: built only while that More is open.
 * Working out every page that shows a Device walks each riser and wall layout,
 * 36 ms on each paint of a typed schedule cell (control check, 2026-10-22),
 * for a section that sits closed. The door's own opening builds it in place.
 */
let later: { document: PlotDocument; deviceIds: readonly string[] } | null = null;

export function showOnBehindMore(moreKey: string, document: PlotDocument, deviceIds: readonly string[]): string {
  installShowOn();
  if (openMoreKey() === moreKey) {
    later = null;
    return showOnSectionHtml(document, deviceIds);
  }
  later = { document, deviceIds };
  listed = null;
  return `<div data-show-on-later hidden></div>`;
}

function fillLater(pop: HTMLElement): void {
  const slot = pop.querySelector<HTMLElement>("[data-show-on-later]");
  if (!slot || !later) return;
  const html = showOnSectionHtml(later.document, later.deviceIds);
  later = null;
  if (html) slot.outerHTML = html;
  else slot.remove();
}

/** The card's Show on section for one or more picked Devices; blank when nothing shows them. */
export function showOnSectionHtml(document: PlotDocument, deviceIds: readonly string[]): string {
  installShowOn();
  const places = whereShownAll(document, deviceIds.map(refOfDevice));
  listed = { document, places };
  if (places.length === 0) return "";
  const body = places.map(linkRow).join("");
  return ppKit.section("show-on", "Show on", body, `<span class="pp-kind">${places.length} ${places.length === 1 ? "place" : "places"}</span>`);
}

// --- the outline: one style sheet, rewritten when the pick changes ------------

let sheet: CSSStyleSheet | null = null;
let lastCss = "";
let live: PlotDocument | null = null;

/** The Devices a selection picks. */
export function pickedDeviceIds(current: PlotSelection | null): string[] {
  return current ? selectionItems(current).filter((item) => item.kind === "device").map((item) => item.id) : [];
}

/** The outline rules for these Devices on every page Plot draws. Blank when none. */
export function showOnCss(document: PlotDocument, deviceIds: readonly string[]): string {
  const found = outlineSelectors(document, deviceIds);
  if (found.length === 0) return "";
  const all = `:is(${found.join(", ")})`;
  return [
    // The Patching Schedule is its own drawing, not a detail page: a row picked there showed nothing (broken-feel audit, 2026-11-10).
    `:is(.detail-sheet, .patching-sheet-table) .ds-hit${all} { fill: var(--accent); fill-opacity: 0.06; stroke: var(--accent); stroke-width: calc(2 * var(--screen-px, 1px)); vector-effect: non-scaling-stroke; }`,
    `.riser-sheet :is(line, path, ellipse, rect)${all} { stroke: var(--accent); stroke-width: calc(2 * var(--screen-px, 1px)); vector-effect: non-scaling-stroke; }`,
    // Color only: a heavier weight would widen the words and shift them on every pick (Visio keeps a picked shape's text as it is).
    `.riser-sheet text${all} { fill: var(--accent); stroke: none; }`,
    // A picked riser label's text block: maxGraph's selection box, one dashed pixel (VERTEX_SELECTION_DASHED).
    `.riser-sheet rect.rs-label-box${all} { stroke-width: var(--screen-px, 1px); stroke-dasharray: calc(4 * var(--screen-px, 1px)) calc(3 * var(--screen-px, 1px)); }`,
  ].join("\n");
}

/** The live outline sheet; a split pane adopts this same object into its shadow root and follows every pick. */
export function showOnStyleSheet(): CSSStyleSheet | null {
  if (sheet || typeof window === "undefined" || typeof CSSStyleSheet === "undefined") return sheet;
  try {
    sheet = new CSSStyleSheet();
    window.document.adoptedStyleSheets = [...window.document.adoptedStyleSheets, sheet];
  } catch {
    sheet = null;
  }
  return sheet;
}

/**
 * The schedule rows he picked himself, by schedule and row number, and the
 * Devices they hold. Excel shows the rows you picked, nothing else: a row
 * picked on a schedule outlines that row alone, not every Parts or Cables row
 * that also counts its Devices (Isaiah, 2026-10-22: a click on N1 lit up A1).
 * Any other pick drops it, and the outline follows the Devices again.
 */
let pickedRows: { rows: readonly { schedule: string; n: string }[]; ids: readonly string[] } | null = null;

const sameIds = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((id) => b.includes(id));

/** The rows he picked himself, as one selector, while the pick is still these Devices. Blank when none. */
export function pickedRowSelector(deviceIds: readonly string[]): string {
  if (!pickedRows || !sameIds(pickedRows.ids, deviceIds)) return "";
  return pickedRows.rows.map((row) => `[data-row-schedule="${CSS.escape(row.schedule)}"][data-row-n="${CSS.escape(row.n)}"]`).join(", ");
}

/** Only the picked rows wear the outline on a schedule page, while the pick is still theirs. */
function pickedRowsCss(deviceIds: readonly string[]): string {
  if (!pickedRows) return "";
  if (!sameIds(pickedRows.ids, deviceIds)) {
    pickedRows = null;
    return "";
  }
  const mine = pickedRows.rows.map((row) => `[data-row-schedule="${CSS.escape(row.schedule)}"][data-row-n="${CSS.escape(row.n)}"]`).join(", ");
  // A pick lives on one plan Sheet, so rows of Devices on two floors outline even when the pick holds one floor's.
  return [
    `.detail-sheet.schedule-sheet .ds-hit[data-row-n]:is(${mine}) { fill: var(--accent); fill-opacity: 0.06; stroke: var(--accent); stroke-width: calc(2 * var(--screen-px, 1px)); vector-effect: non-scaling-stroke; }`,
    `.detail-sheet.schedule-sheet .ds-hit[data-row-n]:not(${mine}) { stroke: none; }`,
    `.detail-sheet.schedule-sheet .ds-hit[data-row-n]:not(${mine}):not(:hover) { fill: transparent; }`,
  ].join("\n");
}

/** Whether a page that wears the outline (a riser, a detail page, a schedule) is on screen. True until main says. */
let pagesShown: () => boolean = () => true;
export function setOutlinePagesShown(shown: () => boolean): void {
  pagesShown = shown;
}
let lateOutline = 0;

function writeOutline(document: PlotDocument | null, current: PlotSelection | null): void {
  const ids = pickedDeviceIds(current);
  if (typeof window !== "undefined") {
    window.clearTimeout(lateOutline);
    lateOutline = 0;
    // On a plan nothing on screen wears the outline, and working it out builds the riser model:
    // 6 ms of every nudge and pick on a job of 143 Devices (paint audit, 2026-11-10). It waits
    // for the hand to rest; a page that wears it asks again as it opens, and gets it at once.
    if (document && ids.length > 0 && !pagesShown()) {
      lateOutline = window.setTimeout(() => {
        lateOutline = 0;
        writeOutlineNow(document, current);
      }, 200);
      return;
    }
  }
  writeOutlineNow(document, current);
}

function writeOutlineNow(document: PlotDocument | null, current: PlotSelection | null): void {
  const ids = pickedDeviceIds(current);
  const css = document ? [showOnCss(document, ids), pickedRowsCss(ids)].filter(Boolean).join("\n") : "";
  if (css === lastCss) return;
  lastCss = css;
  showOnStyleSheet()?.replaceSync(css);
}

/** Every paint of the right panel: remember the job and outline the pick on every page. */
export function syncShowOn(document: PlotDocument, current: PlotSelection | null): void {
  installShowOn();
  live = document;
  writeOutline(document, current);
}

// --- picking a Device from a page Plot draws ----------------------------------

/** The Devices `pickDevices` picks from these: the ones on the plan Sheet of the first placed one. */
function devicesToPick(document: PlotDocument, ids: readonly string[], openSheetId: string): { sheetId: string; on: PlotDocument["devices"][number][] } {
  const devices = ids.flatMap((id) => document.devices.find((device) => device.id === id) ?? []);
  const first = devices.find((device) => device.placement.kind === "placed" && findSheet(document, device.placement.sheetId));
  const sheetId = first?.placement.kind === "placed" ? first.placement.sheetId : openSheetId;
  return { sheetId, on: devices.filter((device) => !first || (device.placement.kind === "placed" && device.placement.sheetId === sheetId)) };
}

/**
 * Pick these Devices as the plan does: on the plan Sheet that holds the
 * first one, so the card, the selection bar and every page agree. A Device
 * on no Sheet yet is picked on the open Sheet.
 */
export function pickDevices(document: PlotDocument, ids: readonly string[], openSheetId: string, quiet = false): void {
  const action = pickSent(document, ids, openSheetId);
  if (!action) return;
  const words = quiet ? "" : action.items.length === 1 ? `${document.devices.find((device) => device.id === action.items[0]!.id)?.name ?? ""} on ${drawingNumber(action.sheetId)}` : `${action.items.length} Blocks on ${drawingNumber(action.sheetId)}`;
  panelAction.peek()?.(action, words);
}

/** The pick `pickDevices` sends for these Devices; null when it sends none. */
export function pickSent(document: PlotDocument, ids: readonly string[], openSheetId: string): PickSent | null {
  const { sheetId, on } = devicesToPick(document, ids, openSheetId);
  return on.length === 0 ? null : { type: "selectItems", sheetId, items: on.map((device) => ({ kind: "device" as const, id: device.id })) };
}

/** The pick `pickDevices` asks for. */
export type PickSent = { readonly type: "selectItems"; readonly sheetId: string; readonly items: readonly { readonly kind: "device"; readonly id: string }[] };

/**
 * Shift, Ctrl or Cmd on a click adds to the pick, as on the plan (slice 16):
 * five schedule rows or two riser groups make one pick for the selection bar.
 * A spot whose Devices are all picked already comes out of the pick. Only
 * the spot's Devices on the pick's plan Sheet count: a riser group on B01
 * and B02 picked from B01 is "all picked" once its B01 Devices are.
 */
export function withPicked(document: PlotDocument, current: PlotSelection | null, ids: readonly string[], adding: boolean): string[] {
  if (!adding) return [...ids];
  const had = pickedDeviceIds(current);
  const sheetId = current?.kind === "pick" && had.length > 0 ? current.sheetId : null;
  const onSheet = (id: string): boolean => {
    const placement = document.devices.find((device) => device.id === id)?.placement;
    return placement?.kind === "placed" && placement.sheetId === sheetId;
  };
  const counted = sheetId ? ids.filter(onSheet) : [...ids];
  if (counted.length === 0) return [...ids];
  if (counted.every((id) => had.includes(id))) return had.filter((id) => !counted.includes(id));
  return [...had, ...counted.filter((id) => !had.includes(id))];
}

/** The spots a click picks Devices from: a wall box, a panel board or door row, a schedule row. */
const PICK_SELECTOR = "[data-wall-box], [data-open-device], [data-open-row]";

/** What a spot picks: a box's own Device, else the Devices that land on it; a board's panel; every Device a schedule row counts. */
function spotPicks(spot: HTMLElement): string[] {
  // A row of a schedule is all of its Devices, as Excel picks the whole row: N1 with 5 cameras picks the 5.
  if (spot.dataset.rowN && spot.dataset.shows) return spot.dataset.shows.split(" ").filter(Boolean);
  const own = spot.dataset.pickDevice ?? spot.dataset.openDevice ?? spot.dataset.openRow;
  if (own) return [own];
  return spot.hasAttribute("data-wall-box") ? (spot.dataset.shows ?? "").split(" ").filter(Boolean) : [];
}

/** The spot under a point; null when his own Shapes or Notes are on top, or no spot is there. */
function spotAt(desk: HTMLElement, x: number, y: number): HTMLElement | null {
  if (typeof window.document.elementsFromPoint !== "function") return null;
  for (const node of window.document.elementsFromPoint(x, y)) {
    if (!desk.contains(node)) continue;
    // His own Shapes and Notes on top win, as the double-click rule has it.
    if (node.closest("[data-shape-id], [data-text-shape], [data-notes-frame], [data-marker-id]")) return null;
    const spot = node.closest<HTMLElement>(PICK_SELECTOR);
    if (spot) return spot;
  }
  return null;
}

/**
 * A right-click on a schedule row, a panel board or a door row picks it as a click does, unless it is
 * already in the pick (Excel and Visio keep the pick a right-click lands in). The Devices it stands for,
 * or null off those spots. It picked nothing and showed the plan's menu with Copy and Delete grayed
 * (broken-feel audit round four, fault 77).
 */
export function pickSpotForMenu(desk: HTMLElement, x: number, y: number): string[] | null {
  if (!live) return null;
  const spot = spotAt(desk, x, y);
  if (!spot || spot.hasAttribute("data-wall-box") || spot.dataset.openRow === "#table") return null;
  const ids = spotPicks(spot);
  if (ids.length === 0) return null;
  const had = pickedDeviceIds(selection.get() ?? live.selection);
  if (ids.every((id) => had.includes(id))) return ids;
  if (rowOf(spot)) pickRows(live, [spot], false);
  else pickDevices(live, ids, openSheetId());
  return ids;
}

/** The first row, board or door row on the open page that the pick stands on, for Shift+F10's menu. */
export function pickedSpot(desk: HTMLElement): HTMLElement | null {
  if (!live) return null;
  const ids = pickedDeviceIds(selection.get() ?? live.selection);
  if (ids.length === 0) return null;
  const rows = pickedRowSelector(ids);
  const row = rows ? desk.querySelector<HTMLElement>(`:is(${rows})`) : null;
  if (row) return row;
  return [...desk.querySelectorAll<HTMLElement>("[data-open-row], [data-open-device]")].find((spot) => spot.dataset.openRow !== "#table" && !spot.hasAttribute("data-wall-box") && spotPicks(spot).some((id) => ids.includes(id))) ?? null;
}

type RowRef = { schedule: string; n: string };
const rowOf = (spot: HTMLElement): RowRef | null => (spot.dataset.rowN && spot.dataset.rowSchedule ? { schedule: spot.dataset.rowSchedule, n: spot.dataset.rowN } : null);
const sameRow = (a: RowRef, b: RowRef): boolean => a.schedule === b.schedule && a.n === b.n;

/**
 * Pick schedule rows, as Excel does: the rows' Devices are the pick, and only
 * these rows wear the outline. Adding toggles a row in or out of the rows
 * picked before, when the pick is still theirs.
 */
function pickRows(document: PlotDocument, spots: readonly HTMLElement[], adding: boolean): void {
  const before = adding && pickedRows && sameIds(pickedRows.ids, pickedDeviceIds(selection.get() ?? document.selection)) ? pickedRows.rows : [];
  let rows: RowRef[] = [...before];
  for (const spot of spots) {
    const row = rowOf(spot);
    if (!row) continue;
    const had = rows.some((one) => sameRow(one, row));
    rows = had && adding && spots.length === 1 ? rows.filter((one) => !sameRow(one, row)) : had ? rows : [...rows, row];
  }
  const desk = window.document.querySelector<HTMLElement>("[data-desk]");
  const ids = [...new Set(rows.flatMap((row) => {
    const spot = desk?.querySelector<HTMLElement>(`.schedule-sheet [data-row-schedule="${CSS.escape(row.schedule)}"][data-row-n="${CSS.escape(row.n)}"]`);
    return spot ? spotPicks(spot) : [];
  }))];
  const on = devicesToPick(document, ids, openSheetId()).on.map((device) => device.id);
  if (on.length === 0) {
    pickedRows = null;
    panelAction.peek()?.({ type: "clearSelection" }, "");
    return;
  }
  // Set before the pick: the selection's change writes the outline straight away.
  pickedRows = { rows, ids: on };
  pickDevices(document, on, openSheetId());
  // The pick may hold the same Devices as before (two rows of one Device): write the outline now.
  writeOutline(document, selection.get() ?? document.selection);
}

/** A drag on a schedule page picks every row it touches, as a drag down Excel's rows does. A click is the click handler's. */
let areaEndedAt = -1;
function startRowArea(event: PointerEvent, svg: SVGSVGElement, sheetId: string, onRow: boolean): void {
  startAreaSelect(event, {
    // Rows go by touch both ways, so the box is always the green one.
    always: "crossing",
    area: ({ caught, adding }) => {
      areaEndedAt = performance.now();
      const doc = live;
      if (!doc) return;
      const spots = [...svg.querySelectorAll<HTMLElement>(".ds-hit[data-row-n]")].filter(caught);
      if (spots.length === 0 && !adding) {
        panelAction.peek()?.({ type: "clearSelection" }, "");
        return;
      }
      pickRows(doc, spots, adding);
    },
    click: () => {
      // A click off the rows, on the page's own paper, picks the Viewport frame as before.
      if (onRow) return;
      if (live && live.selection.kind !== "none") panelAction.peek()?.({ type: "clearSelection" }, "");
      pickFrameAt(sheetId, event);
    },
  });
}

// --- following a link ---------------------------------------------------------

const openSheetId = (): string => window.document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId ?? "";

/** Where on the open page the place's item is: the plan's Device mark, else the outlined spot. */
function placeSelector(document: PlotDocument, place: ShownPlace): string {
  if (place.kind === "plan") return place.deviceIds[0] ? `.device-mark[data-device-id="${CSS.escape(place.deviceIds[0])}"]` : "";
  return outlineSelectors(document, place.deviceIds).map((one) => `.detail-sheet .ds-hit${one}, .riser-sheet ${one}`).join(", ");
}

/** Once the page has opened and drawn (a detail page may still be loading its art), bring the item into view. */
function revealLater(document: PlotDocument, place: ShownPlace): void {
  const selector = placeSelector(document, place);
  if (!selector) return;
  let tries = 0;
  const go = (): void => {
    if (openSheetId() === place.sheetId && revealShown(selector)) return;
    if ((tries += 1) < 40) window.setTimeout(go, 50);
  };
  window.requestAnimationFrame(go);
}

function openPlace(place: ShownPlace, asTable: boolean, at: { x: number; y: number }): void {
  const document = listed?.document;
  const sheet = document ? findSheet(document, openSheetId()) ?? findSheet(document, place.sheetId ?? "") : null;
  if (!document || !sheet) return;
  const context = { document, sheet };
  if ((asTable || !place.sheetId) && place.table) {
    const deviceId = place.deviceIds[0] ?? pickedDeviceIds(selection.get() ?? document.selection)[0];
    pageGo.peek()?.({ kind: "schedule", schedule: place.table, ...(deviceId ? { deviceId } : {}) }, at, context);
    return;
  }
  if (!place.sheetId) return;
  // Opening a Sheet drops the pick (main.ts openSheet); a Show on link keeps it, so the page outlines it.
  const picked = pickedDeviceIds(selection.get() ?? document.selection);
  pageGo.peek()?.({ kind: "sheet", sheetId: place.sheetId }, at, context);
  if (picked.length > 0) pickDevices(live ?? document, picked, place.sheetId, true);
  revealLater(document, place);
}

/** The rows on the open page that a click picks (a schedule row, a patch row, a door or board row), top to bottom, one spot a row. */
function rowSpots(): HTMLElement[] {
  const seen = new Set<string>();
  return [...window.document.querySelectorAll<HTMLElement>('[data-desk]:not(.sp-desk) .ds-hit:is([data-row-n][data-row-schedule], [data-open-row]:not([data-open-row="#table"]), [data-open-device])')].filter((spot) => {
    const key = spotKey(spot);
    return seen.has(key) ? false : Boolean(seen.add(key));
  });
}

const spotKey = (spot: HTMLElement): string => (rowOf(spot) ? `row ${spot.dataset.rowSchedule} ${spot.dataset.rowN}` : `spot ${spot.dataset.openRow ?? spot.dataset.openDevice ?? ""}`);

/** The row the keys picked last, and its Devices, while the pick is still theirs. */
let keyRow: { key: string; ids: readonly string[] } | null = null;

/**
 * Pick the row a step on from `at` (or the first or last, from -1), past rows whose Devices are on no
 * plan. A page of rows walks them with Tab and Shift+Tab, as the riser and the wall layouts walk
 * their shapes: with the keys alone no row could be picked (keys-only walk, fault 49).
 */
function stepRow(at: number, back: boolean): boolean {
  const doc = live;
  const spots = rowSpots();
  if (!doc || spots.length === 0) return false;
  for (let tries = 1; tries <= spots.length; tries += 1) {
    const index = at < 0 ? (back ? spots.length - tries : tries - 1) : (at + (back ? -tries : tries) + spots.length * tries) % spots.length;
    const spot = spots[index]!;
    if (rowOf(spot)) pickRows(doc, [spot], false);
    else {
      const on = devicesToPick(doc, spotPicks(spot), openSheetId()).on.map((device) => device.id);
      if (on.length === 0) continue;
      pickDevices(doc, on, openSheetId());
    }
    const ids = pickedDeviceIds(selection.get() ?? doc.selection);
    if (ids.length === 0) continue;
    keyRow = { key: spotKey(spot), ids };
    spot.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    return true;
  }
  return false;
}

offerFirstPick((back) => {
  if (!live || (selection.get() ?? live.selection).kind !== "none") return false;
  return stepRow(-1, back);
});

function onRowTab(event: KeyboardEvent): void {
  if (event.key !== "Tab" || event.ctrlKey || event.metaKey || event.altKey || !live || !keyRow) return;
  if (!(event.target instanceof HTMLElement) || !event.target.matches("[data-desk]:not(.sp-desk)")) return;
  const row = keyRow;
  if (!sameIds(row.ids, pickedDeviceIds(selection.get() ?? live.selection))) {
    keyRow = null;
    return;
  }
  const at = rowSpots().findIndex((spot) => spotKey(spot) === row.key);
  if (at < 0 || !stepRow(at, event.shiftKey)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}

/** Once: the card's links, the picks on generated pages, and the outline following the selection. */
export function installShowOn(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof window === "undefined" || marks.__plotShowOn) return;
  marks.__plotShowOn = true;
  onMoreOpen(fillLater);
  selection.onChange((current) => writeOutline(live, current));
  window.addEventListener("keydown", onRowTab, true);
  window.addEventListener("pointerdown", (event) => {
    if (!live) return;
    const paper = paperPressOn(event, "svg.schedule-sheet[data-schedule-sheet]");
    if (!paper) return;
    const target = event.target instanceof Element ? event.target : null;
    const desk = target?.closest<HTMLElement>("[data-desk]");
    const onRow = Boolean(desk && spotAt(desk, event.clientX, event.clientY));
    // Off the rows, ahead of the frame's own pick (desk-tools.ts), which would flash blue under the box;
    // in Viewport mode, ahead of the plan's own pick and marquee.
    if (!onRow || desk?.dataset.focus === "viewport") {
      event.stopPropagation();
      event.preventDefault();
    }
    startRowArea(event, paper.svg, paper.sheetId, onRow);
  }, true);
  window.document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const link = target?.closest<HTMLElement>("[data-selection-section] [data-show-on], [data-selection-section] [data-show-table]");
    if (link) {
      const index = Number(link.dataset.showOn ?? link.dataset.showTable);
      const place = listed?.places[index];
      if (!place) return;
      event.preventDefault();
      const box = link.getBoundingClientRect();
      openPlace(place, link.dataset.showTable !== undefined, { x: box.left, y: box.bottom });
      return;
    }
    // A click on a riser group is riser-trace.ts's; a click on a box, a board, a door row or a schedule row picks its Device here.
    const desk = target?.closest<HTMLElement>("[data-desk]");
    if (!desk || !live || event.button !== 0 || event.defaultPrevented) return;
    // The click that ends a drag box is not a pick of the row under the pointer.
    if (performance.now() - areaEndedAt < 400) return;
    const spot = spotAt(desk, event.clientX, event.clientY);
    if (!spot) return;
    const adding = event.shiftKey || event.ctrlKey || event.metaKey;
    if (rowOf(spot)) {
      pickRows(live, [spot], adding);
      return;
    }
    const ids = spotPicks(spot);
    const next = ids.length > 0 ? withPicked(live, selection.get() ?? live.selection, ids, adding) : [];
    if (next.length > 0) pickDevices(live, next, openSheetId());
    // A click on a UPS or a rack picks that box alone (wall-box-drag.ts), as a click on another shape does in Visio.
    else if (ids.length > 0 || !adding) panelAction.peek()?.({ type: "clearSelection" }, "");
  });
}
