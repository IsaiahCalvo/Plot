import { placedWord } from "../document/placed-marks.ts";
import { isEllipse } from "../document/ellipse.ts";
import type { PlotDocument } from "../document/model.ts";
import { keepKeysOn } from "../shell/keep-keys.ts";
import type { Sheet } from "../document/sheet.ts";
import { isTurnedRectangle, type Shape } from "../document/shapes.ts";
import { selectionItems } from "../document/select.ts";
import { historyFacts, selectItems } from "../shell/contracts.ts";
import { icon, type IconName } from "../shell/icons.ts";
import { zoomToSelection } from "./edit-clipboard.ts";
import { clockTime, revealCurrentStep } from "./history-panel.ts";
import { outsideFrame, type Stray } from "../document/frame-keep.ts";
import { markerNumber } from "../document/notes.ts";
import { panelAction } from "../shell/selection-panel.ts";

/**
 * The Markups list, Bluebeam's: every Shape on the open Sheet (lines, text,
 * callouts, dimensions, symbols, walls, zones) with its type, what it says,
 * its Layer, and when it was added this session. Type a word or pick a type to
 * narrow it; click a row to pick that Shape and zoom to it.
 */

type Kind = { word: string; glyph: IconName; group: string };

const KINDS: Readonly<Record<string, Kind>> = {
  line: { word: "Line", glyph: "line", group: "lines" },
  arrow: { word: "Arrow", glyph: "arrow", group: "lines" },
  polyline: { word: "Polyline", glyph: "polyline", group: "lines" },
  pen: { word: "Pen", glyph: "pen", group: "lines" },
  curve: { word: "Pen", glyph: "pen", group: "lines" },
  arc: { word: "Arc", glyph: "arc", group: "lines" },
  rectangle: { word: "Rectangle", glyph: "square", group: "shapes" },
  circle: { word: "Ellipse", glyph: "circle", group: "shapes" },
  cloud: { word: "Cloud", glyph: "cloud", group: "shapes" },
  text: { word: "Text", glyph: "text", group: "text" },
  callout: { word: "Callout", glyph: "callout", group: "text" },
  dimension: { word: "Dimension", glyph: "dimension", group: "dimensions" },
  matchline: { word: "Match line", glyph: "matchline", group: "text" },
  symbol: { word: "Symbol", glyph: "block", group: "symbols" },
  wall: { word: "Wall", glyph: "wall", group: "walls" },
  zone: { word: "Location", glyph: "zone", group: "walls" },
  divider: { word: "Location divider", glyph: "divider", group: "walls" },
};

const GROUPS: readonly [string, string][] = [
  ["all", "All types"], ["lines", "Lines"], ["shapes", "Shapes"], ["text", "Text and callouts"],
  ["dimensions", "Dimensions"], ["symbols", "Symbols"], ["walls", "Walls and locations"],
];

const filter = { text: "", group: "all" };

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function kindOf(shape: Shape): Kind {
  const geom = shape.geom as { kind: string; closed?: boolean; region?: string; spline?: true };
  const placed = placedWord(shape);
  if (placed) return { word: placed, glyph: placed === "Stamp" ? "stamp" : placed === "Note" ? "stickyNote" : "link", group: placed === "Hyperlink" ? "shapes" : "text" };
  if (geom.kind === "image") return { word: "Image", glyph: "image", group: "shapes" };
  if (isEllipse(geom)) return { word: "Ellipse", glyph: "circle", group: "shapes" };
  if (geom.kind === "curve" && geom.spline) return { word: "Spline", glyph: "spline", group: "lines" };
  if (geom.kind === "pen" && shape.stroke.blend === "multiply") return { word: "Highlight", glyph: "highlighter", group: "lines" };
  if (geom.kind === "polyline" && geom.region === "hatch") return { word: "Hatch", glyph: "hatch", group: "shapes" };
  // A turned Rectangle is kept as its four turned corners, and is still a Rectangle to him.
  if (isTurnedRectangle(shape) && KINDS.rectangle) return KINDS.rectangle;
  if (geom.kind === "polyline" && geom.closed) return { word: "Polygon", glyph: "polygon", group: "shapes" };
  return KINDS[geom.kind] ?? { word: geom.kind, glyph: "square", group: "shapes" };
}

function detailOf(shape: Shape): string {
  const geom = shape.geom as { text?: unknown; name?: unknown };
  const said = typeof geom.text === "string" ? geom.text : typeof geom.name === "string" ? geom.name : "";
  return said.replace(/\s+/g, " ").trim().slice(0, 60);
}

/** Everything a Shape says, whole, for the Excel file (the list cuts it short to fit). */
function fullText(shape: Shape): string {
  const geom = shape.geom as { text?: unknown; name?: unknown };
  const said = typeof geom.text === "string" ? geom.text : typeof geom.name === "string" ? geom.name : "";
  return said.replace(/\s+/g, " ").trim();
}

/**
 * Every markup in the job, Page by Page, as rows for Excel: Okular's Reviews
 * list, which shows a file's markups grouped by page, and Bluebeam's Markups
 * summary. A reviewer can sort it, add a column for answers, and send it on.
 */
export function markupsSummaryRows(document: PlotDocument): string[][] {
  const layers = new Map(document.layers.map((layer) => [layer.id, layer.name]));
  const rows: string[][] = [["Page", "Type", "Says", "Layer", "Color"]];
  for (const sheet of document.sections.flatMap((section) => section.sheets)) {
    for (const shape of sheet.shapes) {
      rows.push([sheet.name, kindOf(shape).word, fullText(shape), layers.get(shape.layerId) ?? "", shape.stroke.color]);
    }
  }
  return rows;
}

/**
 * Each mark's name in the list: its kind, numbered in drawing order when the Page has more than one of that
 * kind ("Line 1", "Line 2"), so six rows no longer all read "Line" (issue 751).
 */
function markNames(shapes: readonly Shape[]): Map<string, string> {
  const words = shapes.map((shape) => kindOf(shape).word);
  const totals = new Map<string, number>();
  for (const word of words) totals.set(word, (totals.get(word) ?? 0) + 1);
  const counts = new Map<string, number>();
  const names = new Map<string, string>();
  shapes.forEach((shape, index) => {
    const word = words[index]!;
    const n = (counts.get(word) ?? 0) + 1;
    counts.set(word, n);
    names.set(shape.id, (totals.get(word) ?? 0) > 1 ? `${word} ${n}` : word);
  });
  return names;
}

/** The mark's own ink as a small pill beside its name; a color that isn't a plain CSS color shows none. */
function inkPill(color: string): string {
  return /^(#[0-9a-f]{3,8}|[a-z]+)$/i.test(color) ? `<i class="pp-pill ml-ink" style="background:${color}" aria-hidden="true"></i>` : "";
}

/**
 * When each Shape first appears in this session's history. A mark already there when the job opened has no
 * time: "Earlier" on every row told you nothing (issue 751).
 */
function addedTimes(sheet: Sheet): Map<string, string> {
  const steps = (historyFacts.peek()?.timeline() ?? []).filter((entry) => entry.offset <= 0);
  const seen = new Map<string, string>();
  steps.forEach((entry, index) => {
    const there = entry.document.sections.flatMap((section) => section.sheets).find((item) => item.id === sheet.id)
      ?? entry.document.sections.flatMap((section) => section.sheets).find((item) => item.shapes === sheet.shapes);
    const when = index === 0 ? "" : clockTime(entry.at);
    for (const shape of there?.shapes ?? []) {
      if (!seen.has(shape.id)) seen.set(shape.id, when);
    }
  });
  return seen;
}

/**
 * The owner's demo comment: what sits on the plan belongs inside the
 * Viewport. An old file can still have a Device, Shape or Marker the frame
 * cuts or hides; each is named here with a warning, and one button pulls
 * them all back inside (frame-keep.ts).
 */
function strayName(document: PlotDocument, sheet: Sheet, stray: Stray): string {
  if (stray.kind === "device") return `Block ${document.devices.find((d) => d.id === stray.id)?.name ?? ""}`.trim();
  if (stray.kind === "marker") {
    const marker = sheet.markers.find((m) => m.id === stray.id);
    const n = marker ? markerNumber(sheet.notes, marker) : null;
    return n === null ? "Keynote" : `Keynote ${n}`;
  }
  const shape = sheet.shapes.find((s) => s.id === stray.id);
  return shape ? `${kindOf(shape).word} ${detailOf(shape)}`.trim() : "Annotation";
}

function strayHtml(document: PlotDocument, sheet: Sheet, strays: readonly Stray[]): string {
  if (strays.length === 0) return "";
  const rows = strays
    .map((stray) => {
      const why = stray.gone ? "outside" : "cut off";
      return `<li><button type="button" class="ml-row is-stray" data-stray-kind="${stray.kind}" data-stray="${esc(stray.id)}">${icon("warn", 14)}<span class="ml-type">${esc(strayName(document, sheet, stray))}</span><span class="ml-detail">${why}</span></button></li>`;
    })
    .join("");
  const count = strays.length === 1 ? "1 thing sits outside the Viewport" : `${strays.length} things sit outside the Viewport`;
  return `<div class="ml-stray" role="status" data-strays>
      <p class="ml-stray-head">${icon("warn", 14)}<span>${count}. It doesn't print whole.</span></p>
      <ol class="ml-list">${rows}</ol>
      <button type="button" class="p-btn" data-pull-inside>Pull inside the Viewport</button>
    </div>`;
}

function exportButton(document: PlotDocument): string {
  const any = document.sections.some((section) => section.sheets.some((sheet) => sheet.shapes.length > 0));
  return `<button type="button" class="p-btn ml-export" data-export-markups title="Save the markups on every Page as an Excel file"${any ? "" : " disabled"}>${icon("fileDown", 14)}<span>Export .xlsx</span></button>`;
}

export function renderMarkupsListHtml(input: { document: PlotDocument; sheet: Sheet | null }): string {
  if (!input.sheet) return `<p class="empty-line">Open a Page to see its markups.</p>`;
  const sheet = input.sheet;
  const strays = outsideFrame(input.document, sheet);
  const strayShapes = new Set(strays.filter((stray) => stray.kind === "shape").map((stray) => stray.id));
  const picked = new Set(selectionItems(input.document.selection).filter((item) => item.kind === "shape").map((item) => item.id));
  const layers = new Map(input.document.layers.map((layer) => [layer.id, layer.name]));
  const added = addedTimes(sheet);
  const names = markNames(sheet.shapes);
  const rows = sheet.shapes.map((shape) => {
    const kind = kindOf(shape);
    const name = names.get(shape.id) ?? kind.word;
    const detail = detailOf(shape);
    const layer = layers.get(shape.layerId) ?? "";
    const hay = `${name} ${detail} ${layer}`.toLowerCase();
    return `<li data-markup-group="${kind.group}" data-markup-hay="${esc(hay)}"><button type="button" class="ml-row${strayShapes.has(shape.id) ? " is-stray" : ""}" data-markup="${esc(shape.id)}" aria-pressed="${picked.has(shape.id)}">
      ${icon(strayShapes.has(shape.id) ? "warn" : kind.glyph, 14)}${inkPill(shape.stroke.color)}<span class="ml-type">${esc(name)}</span><span class="ml-detail"${detail ? ` title="${esc(detail)}"` : ""}>${esc(detail)}</span>
      <span class="ml-layer">${esc(layer)}</span><span class="ml-time num">${esc(added.get(shape.id) ?? "")}</span></button></li>`;
  }).join("");
  const options = GROUPS.map(([id, label]) => `<option value="${id}" ${id === filter.group ? "selected" : ""}>${label}</option>`).join("");
  return `<div class="ml" data-markups>
    <div class="ml-filter">
      <label class="p-search">${icon("search", 14)}<input type="search" data-markup-search placeholder="Filter by type, text or Layer" value="${esc(filter.text)}" aria-label="Filter markups" autocomplete="off" spellcheck="false" /></label>
      <span class="pp-select"><select data-markup-group-pick aria-label="Type">${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>
    </div>
    ${strayHtml(input.document, sheet, strays)}
    <div class="ml-foot"><p class="ml-count" data-markup-count></p>${exportButton(input.document)}</div>
    ${sheet.shapes.length ? `<ol class="ml-list${sheet.shapes.some((shape) => added.get(shape.id)) ? " has-times" : ""}">${rows}</ol>` : `<p class="empty-line">Nothing drawn on this Page yet.</p>`}
  </div>`;
}

/** Show only the rows the filter keeps, in place, so typing never loses focus. */
export function applyMarkupFilter(root: ParentNode = document): void {
  const list = root.querySelector<HTMLElement>("[data-markups]");
  if (!list) return;
  const words = filter.text.toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  const rows = list.querySelectorAll<HTMLElement>("[data-markup-group]");
  rows.forEach((row) => {
    const hay = row.dataset.markupHay ?? "";
    const keep = (filter.group === "all" || row.dataset.markupGroup === filter.group) && words.every((word) => hay.includes(word));
    if (row.hidden !== !keep) row.hidden = !keep;
    if (keep) shown += 1;
  });
  // Written only when it changes: the observer below runs this after any change
  // on the page, so writing the same words again woke it every frame, for as
  // long as a Sheet with Markups was open (6 to 12 ms a frame, 2026-10-21).
  const count = list.querySelector<HTMLElement>("[data-markup-count]");
  const said = rows.length === 0 ? "" : shown === rows.length ? `${rows.length} on this Page` : `${shown} of ${rows.length} shown`;
  if (count && count.textContent !== said) count.textContent = said;
}

let bound = false;
/** The row a Shift+click in the Markups list runs from. */
let anchor = "";

export function bindMarkupsPanel(): void {
  if (bound) return;
  bound = true;
  // A repaint writes the list fresh; put the filter back on it, and keep the
  // History panel's current step in view. Once a frame at most.
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      applyMarkupFilter();
      revealCurrentStep();
    });
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener("input", (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.matches("[data-markup-search]")) {
      filter.text = target.value;
      applyMarkupFilter();
    } else if (target instanceof HTMLSelectElement && target.matches("[data-markup-group-pick]")) {
      filter.group = target.value;
      applyMarkupFilter();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement && event.target.matches("[data-markup-search]")) event.stopPropagation();
  }, true);
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const sheetId = target?.closest("[data-markups]") ? document.querySelector<HTMLElement>("[data-desk]")?.dataset.sheetId : undefined;
    if (target?.closest("[data-pull-inside]") && sheetId) {
      panelAction.peek()?.({ type: "pullIntoViewport", sheetId }, "Pulled inside the Viewport");
      return;
    }
    const stray = target?.closest<HTMLElement>("[data-stray]");
    if (stray?.dataset.stray) {
      const kind = stray.dataset.strayKind;
      if (kind === "device" || kind === "shape") {
        selectItems.peek()?.([{ kind, id: stray.dataset.stray }]);
        requestAnimationFrame(() => requestAnimationFrame(() => zoomToSelection()));
      } else if (kind === "marker" && sheetId) {
        panelAction.peek()?.({ type: "selectMarker", sheetId, markerId: stray.dataset.stray }, "");
      }
      return;
    }
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-markup]") : null;
    const id = row?.dataset.markup;
    if (!id) return;
    // Bluebeam's list, and every file list: Ctrl or ⌘ adds a row to the pick or takes it out, Shift
    // takes the rows from the last one clicked to this one. Both used to pick the one row alone.
    const shown = [...document.querySelectorAll<HTMLElement>("[data-left-panel-host] [data-markup]")].filter((el) => el.getClientRects().length > 0);
    const order = shown.map((el) => el.dataset.markup ?? "");
    const held = shown.filter((el) => el.getAttribute("aria-pressed") === "true").map((el) => el.dataset.markup ?? "");
    let ids = [id];
    if (event.ctrlKey || event.metaKey) {
      ids = held.includes(id) ? held.filter((one) => one !== id) : [...held, id];
    } else if (event.shiftKey && anchor && order.includes(anchor)) {
      const [from, to] = [order.indexOf(anchor), order.indexOf(id)].sort((a, b) => a - b);
      ids = order.slice(from, (to ?? 0) + 1);
    }
    if (!event.shiftKey) anchor = id;
    selectItems.peek()?.(ids.map((one) => ({ kind: "shape" as const, id: one })));
    if (ids.length > 0) requestAnimationFrame(() => requestAnimationFrame(() => zoomToSelection()));
    // Pressed with Enter: the keys stay on the row, as in Bluebeam's list, so the arrows go on down
    // the list. They fell to the plan, where the next arrow nudged the markup (keys-only walk, fault 58).
    if (event.detail === 0) keepKeysOn(`[data-left-panel-host] [data-markup="${CSS.escape(id)}"]`);
  });
}
