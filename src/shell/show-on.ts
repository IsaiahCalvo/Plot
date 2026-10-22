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
    `.detail-sheet .ds-hit${all} { fill: var(--accent-wash); fill-opacity: 0.4; stroke: var(--accent); stroke-width: 2px; vector-effect: non-scaling-stroke; }`,
    `.riser-sheet :is(line, path, ellipse, rect)${all} { stroke: var(--accent); stroke-width: 2px; vector-effect: non-scaling-stroke; }`,
    // Color only: a heavier weight would widen the words and shift them on every pick (Visio keeps a picked shape's text as it is).
    `.riser-sheet text${all} { fill: var(--accent); stroke: none; }`,
    // A picked riser label's text block: maxGraph's selection box, one dashed pixel (VERTEX_SELECTION_DASHED).
    `.riser-sheet rect.rs-label-box${all} { stroke-width: 1px; stroke-dasharray: 4 3; }`,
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

function writeOutline(document: PlotDocument | null, current: PlotSelection | null): void {
  const css = document ? showOnCss(document, pickedDeviceIds(current)) : "";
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

/**
 * Pick these Devices as the plan does: on the plan Sheet that holds the
 * first one, so the card, the selection bar and every page agree. A Device
 * on no Sheet yet is picked on the open Sheet.
 */
export function pickDevices(document: PlotDocument, ids: readonly string[], openSheetId: string, quiet = false): void {
  const devices = ids.flatMap((id) => document.devices.find((device) => device.id === id) ?? []);
  if (devices.length === 0) return;
  const first = devices.find((device) => device.placement.kind === "placed" && findSheet(document, device.placement.sheetId));
  const sheetId = first?.placement.kind === "placed" ? first.placement.sheetId : openSheetId;
  const on = devices.filter((device) => !first || (device.placement.kind === "placed" && device.placement.sheetId === sheetId));
  const words = quiet ? "" : on.length === 1 ? `${on[0]!.name} on ${drawingNumber(sheetId)}` : `${on.length} Devices on ${drawingNumber(sheetId)}`;
  panelAction.peek()?.({ type: "selectItems", sheetId, items: on.map((device) => ({ kind: "device" as const, id: device.id })) }, words);
}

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

/** What a spot picks: a box's own Device, else the Devices that land on it; a board's panel; a row's Device. */
function spotPicks(spot: HTMLElement): string[] {
  const own = spot.dataset.pickDevice ?? spot.dataset.openDevice ?? spot.dataset.openRow;
  if (own) return [own];
  return spot.hasAttribute("data-wall-box") ? (spot.dataset.shows ?? "").split(" ").filter(Boolean) : [];
}

/** The Devices under a point; null when no spot is there (a box that holds no Device gives none). */
function pickAt(desk: HTMLElement, x: number, y: number): string[] | null {
  if (typeof window.document.elementsFromPoint !== "function") return null;
  for (const node of window.document.elementsFromPoint(x, y)) {
    if (!desk.contains(node)) continue;
    // His own Shapes and Notes on top win, as the double-click rule has it.
    if (node.closest("[data-shape-id], [data-text-shape], [data-notes-frame], [data-marker-id]")) return null;
    const spot = node.closest<HTMLElement>(PICK_SELECTOR);
    if (spot) return spotPicks(spot);
  }
  return null;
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

/** Once: the card's links, the picks on generated pages, and the outline following the selection. */
export function installShowOn(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof window === "undefined" || marks.__plotShowOn) return;
  marks.__plotShowOn = true;
  onMoreOpen(fillLater);
  selection.onChange((current) => writeOutline(live, current));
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
    const ids = pickAt(desk, event.clientX, event.clientY);
    if (!ids) return;
    const adding = event.shiftKey || event.ctrlKey || event.metaKey;
    const next = ids.length > 0 ? withPicked(live, selection.get() ?? live.selection, ids, adding) : [];
    if (next.length > 0) pickDevices(live, next, openSheetId());
    // A click on a UPS or a rack picks that box alone (wall-box-drag.ts), as a click on another shape does in Visio.
    else if (ids.length > 0 || !adding) panelAction.peek()?.({ type: "clearSelection" }, "");
  });
}
