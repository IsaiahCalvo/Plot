import { placedWord } from "../document/placed-marks.ts";
import { isEllipse } from "../document/ellipse.ts";
import type { PlotDocument } from "../document/model.ts";
import { keepKeysOn } from "../shell/keep-keys.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import { isTurnedRectangle, type Shape } from "../document/shapes.ts";
import { selectionItems } from "../document/select.ts";
import { selectItems } from "../shell/contracts.ts";
import { createSlot } from "../shell/store.ts";
import { tipAttrs } from "../shell/tooltip.ts";
import { icon, type IconName } from "../shell/icons.ts";
import { zoomToSelection } from "./edit-clipboard.ts";
import { markPerson } from "./mark-who.ts";
import { suiteState } from "../suite/suite-account.ts";
import { revealCurrentStep } from "./history-panel.ts";
import { outsideFrame, type Stray } from "../document/frame-keep.ts";
import { markerNumber } from "../document/notes.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { openManageMenu } from "./manage-ui.ts";
import { say } from "./edit-command.ts";

/**
 * The Annotations panel, Survey's (sidebar/MarkupsPanel.jsx, KAL-1001): every
 * mark in the set, Page by Page, with its color, who drew it and where. Search
 * it, narrow it by kind or person, group it by kind, Page, person or Layer. A
 * click opens the mark's Page, picks it and zooms to it; a right-click has Survey's two rows.
 */

/** main.ts opens the Page a mark is on, picks these marks there and zooms to them. */
export const goToMarks = createSlot<(sheetId: string, shapeIds: readonly string[]) => void>("goToMarks");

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
  text: { word: "Text", glyph: "textBox", group: "text" },
  callout: { word: "Callout", glyph: "calloutBox", group: "text" },
  dimension: { word: "Dimension", glyph: "dimension", group: "dimensions" },
  matchline: { word: "Match line", glyph: "matchline", group: "text" },
  symbol: { word: "Symbol", glyph: "block", group: "symbols" },
  wall: { word: "Wall", glyph: "wall", group: "walls" },
  zone: { word: "Location", glyph: "zone", group: "walls" },
  divider: { word: "Location divider", glyph: "divider", group: "walls" },
};

/** Survey's order and its words for more than one; a word not here goes last, with an s. */
const MANY: readonly (readonly [string, string])[] = [
  ["Cloud", "Clouds"], ["Callout", "Callouts"], ["Text", "Text boxes"], ["Note", "Notes"], ["Stamp", "Stamps"], ["Rectangle", "Rectangles"], ["Ellipse", "Ellipses"],
  ["Polygon", "Polygons"], ["Polyline", "Polylines"], ["Line", "Lines"], ["Arrow", "Arrows"], ["Arc", "Arcs"], ["Spline", "Splines"], ["Pen", "Pen strokes"], ["Highlight", "Highlighter strokes"],
  ["Hatch", "Hatches"], ["Dimension", "Dimensions"], ["Image", "Images"], ["Hyperlink", "Hyperlinks"], ["Symbol", "Symbols"], ["Match line", "Match lines"], ["Wall", "Walls"], ["Location", "Locations"], ["Location divider", "Location dividers"],
];
const kindRank = (word: string): number => {
  const at = MANY.findIndex(([one]) => one === word);
  return at < 0 ? MANY.length : at;
};
const manyOf = (word: string): string => MANY[kindRank(word)]?.[1] ?? `${word}s`;

type GroupBy = "page" | "kind" | "person" | "layer";
const GROUPINGS: readonly (readonly [GroupBy, string])[] = [["kind", "Group by kind"], ["page", "Group by page"], ["person", "Group by person"], ["layer", "Group by Layer"]];
const GROUP_KEY = "plot.annotations.group";

function keptGroup(): GroupBy {
  try {
    const kept = localStorage.getItem(GROUP_KEY);
    return GROUPINGS.find(([id]) => id === kept)?.[0] ?? "kind";
  } catch {
    return "kind";
  }
}

const filter = { text: "", kinds: new Set<string>(), person: "", by: null as GroupBy | null, shut: new Set<string>() };
const groupBy = (): GroupBy => (filter.by ??= keptGroup());

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function kindOf(shape: Shape): Kind {
  const geom = shape.geom as { kind: string; closed?: boolean; region?: string; spline?: true };
  const placed = placedWord(shape);
  if (placed) return { word: placed, glyph: placed === "Stamp" ? "stamp" : placed === "Note" ? "stickyNote" : "hyperlink", group: placed === "Hyperlink" ? "shapes" : "text" };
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

/** A mark's kind in the list's word: "Rectangle". */
export const markWord = (shape: Shape): string => kindOf(shape).word;

const GLYPHS: Readonly<Record<string, IconName>> = { Stamp: "stamp", Note: "stickyNote", Hyperlink: "link", Image: "image", Ellipse: "circle", Spline: "spline", Highlight: "highlighter", Hatch: "hatch", Polygon: "polygon", ...Object.fromEntries(Object.values(KINDS).map((kind) => [kind.word, kind.glyph])) };
export const markGlyph = (word: string): IconName => GLYPHS[word] ?? "annotations";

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

/** One mark in the list. */
export type MarkRow = {
  readonly id: string;
  readonly sheetId: string;
  /** "B01", as the title block prints it. */
  readonly page: string;
  readonly kind: string;
  /** Its words, else its Subject, else its numbered kind. */
  readonly title: string;
  readonly name: string;
  readonly subject: string;
  readonly note: string;
  readonly color: string;
  readonly person: string;
  readonly layer: string;
};

let rowsMemo: { readonly from: readonly unknown[]; readonly rows: readonly MarkRow[] } | null = null;

/** Every mark in the set, Page by Page. A pick changes no Section, so a click reuses the rows. */
export function markRows(document: PlotDocument): readonly MarkRow[] {
  const from = [document.sections, document.layers, suiteState().name];
  if (rowsMemo && rowsMemo.from.every((value, i) => value === from[i])) return rowsMemo.rows;
  const layers = new Map(document.layers.map((layer) => [layer.id, layer.name]));
  const rows = document.sections.flatMap((section) => section.sheets).flatMap((sheet) => {
    const names = markNames(sheet.shapes);
    return sheet.shapes.map((shape): MarkRow => {
      const kind = kindOf(shape).word;
      const name = names.get(shape.id) ?? kind;
      return {
        id: shape.id,
        sheetId: sheet.id,
        page: drawingNumber(sheet.id),
        kind,
        title: detailOf(shape) || shape.subject || name,
        name,
        subject: shape.subject ?? "",
        note: (shape.note ?? "").replace(/\s+/g, " "),
        color: /^(#[0-9a-f]{3,8}|[a-z]+)$/i.test(shape.stroke.color) ? shape.stroke.color : "",
        person: markPerson(shape),
        layer: layers.get(shape.layerId) ?? "",
      };
    });
  });
  rowsMemo = { from, rows };
  return rows;
}

export type MarkFilter = { readonly text?: string; readonly kinds?: ReadonlySet<string>; readonly person?: string };

export function filterMarkRows(rows: readonly MarkRow[], by: MarkFilter): readonly MarkRow[] {
  const words = (by.text ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((row) => {
    if (by.kinds?.size && !by.kinds.has(row.kind)) return false;
    if (by.person && row.person !== by.person) return false;
    if (words.length === 0) return true;
    const hay = `${row.name} ${manyOf(row.kind)} ${row.title} ${row.subject} ${row.note} ${row.layer} ${row.page} ${row.person}`.toLowerCase();
    return words.every((word) => hay.includes(word));
  });
}

type RowGroup = { readonly key: string; readonly label: string; readonly rows: readonly MarkRow[] };

/** In the set's own order by Page, in Survey's order by kind, and by name for people and Layers. */
export function groupMarkRows(rows: readonly MarkRow[], by: GroupBy): readonly RowGroup[] {
  const groups = new Map<string, MarkRow[]>();
  const keyOf = (row: MarkRow): string => (by === "page" ? row.sheetId : by === "kind" ? row.kind : by === "person" ? row.person : row.layer);
  for (const row of rows) {
    const key = keyOf(row);
    const list = groups.get(key);
    if (list) list.push(row);
    else groups.set(key, [row]);
  }
  const out = [...groups].map(([key, list]) => ({ key: `${by}:${key}`, label: by === "page" ? `Page ${list[0]!.page}` : by === "kind" ? manyOf(key) : key || "No Layer", rows: list }));
  if (by === "page") return out;
  return out.sort((a, b) => (by === "kind" ? kindRank(a.rows[0]!.kind) - kindRank(b.rows[0]!.kind) : 0) || a.label.localeCompare(b.label));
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
  return `<button type="button" class="icon-btn ml-export" data-export-markups ${tipAttrs("Save this list as Excel")}${any ? "" : " disabled"}>${icon("download")}</button>`;
}

const select = (attr: string, label: string, options: readonly (readonly [string, string])[], value: string): string =>
  `<span class="pp-select ml-by"><select ${attr} aria-label="${label}">${options.map(([id, words]) => `<option value="${esc(id)}"${id === value ? " selected" : ""}>${esc(words)}</option>`).join("")}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>`;

/** How light an ink is, 0 to 1 (WCAG 2.1). */
function lightness(ink: string): number | null {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(ink);
  if (!hex) return null;
  const [r, g, b] = hex.slice(1).map((part) => {
    const v = parseInt(part, 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** What the mark is, in its own ink. An ink the panel would hide (navy on dark, white on light; yellow stays yellow, as in Survey) takes the panel's words' grey there. */
function glyphHtml(row: MarkRow): string {
  const light = row.color ? lightness(row.color) : null;
  const hides = light === null ? "" : `${light < 0.065 ? " hides-on-dark" : ""}${/^#([e-f][0-9a-f]){3}/i.test(row.color!) ? " hides-on-light" : ""}`;
  return `<span class="ml-ink${hides}"${row.color ? ` style="--ink-of-mark:${row.color}"` : ""} aria-hidden="true">${icon(markGlyph(row.kind), 16)}</span>`;
}

function rowHtml(row: MarkRow, by: GroupBy, oneLayer: boolean, picked: ReadonlySet<string>, strays: ReadonlySet<string>): string {
  const meta = [row.title === row.name ? "" : row.name, row.title === row.subject ? "" : row.subject, by === "person" ? "" : row.person, by === "layer" || oneLayer ? "" : row.layer].filter(Boolean).join(" · ");
  const stray = strays.has(row.id);
  return `<li><button type="button" class="ml-row is-mark${stray ? " is-stray" : ""}" data-markup="${esc(row.id)}" data-markup-sheet="${esc(row.sheetId)}" aria-pressed="${picked.has(row.id)}">
      ${stray ? icon("warn", 16) : glyphHtml(row)}
      <span class="ml-main"><span class="ml-type">${esc(row.title)}</span><span class="ml-meta">${esc(meta)}</span>${row.note ? `<span class="ml-note">${esc(row.note.slice(0, 160))}</span>` : ""}</span>
      ${by === "page" ? "" : `<span class="ml-page num">${esc(row.page)}</span>`}</button></li>`;
}

/** The count and the groups: what a search, a chip or a drop-down changes. */
function bodyHtml(input: { document: PlotDocument; sheet: Sheet | null }): string {
  const rows = markRows(input.document);
  if (rows.length === 0) return `<p class="empty-line">No annotations yet. Marks you draw show up here.</p>`;
  const shown = filterMarkRows(rows, filter);
  const picked = new Set(selectionItems(input.document.selection).filter((item) => item.kind === "shape").map((item) => item.id));
  const strays = new Set(input.sheet ? outsideFrame(input.document, input.sheet).filter((stray) => stray.kind === "shape").map((stray) => stray.id) : []);
  const narrowed = filter.text.trim() !== "" || filter.kinds.size > 0 || filter.person !== "";
  const by = groupBy();
  const oneLayer = rows.every((row) => row.layer === rows[0]!.layer);
  const count = narrowed ? `${shown.length.toLocaleString("en-US")} of ${rows.length.toLocaleString("en-US")} annotations` : `${rows.length.toLocaleString("en-US")} ${rows.length === 1 ? "annotation" : "annotations"}`;
  const groups = groupMarkRows(shown, by).map((group) => {
    const open = !filter.shut.has(group.key);
    return `<section class="ml-group"><button type="button" class="ml-group-head" data-markup-fold="${esc(group.key)}" aria-expanded="${open}">${icon("caret", 12)}<span>${esc(group.label)}</span><span class="ml-n num">${group.rows.length.toLocaleString("en-US")}</span></button>
      ${open ? `<ol class="ml-list">${group.rows.map((row) => rowHtml(row, by, oneLayer, picked, strays)).join("")}</ol>` : ""}</section>`;
  });
  return `<p class="ml-count" aria-live="polite"><span data-markup-count>${count}</span>${narrowed ? `<button type="button" class="ml-clear" data-markup-clear>Clear</button>` : ""}</p>${groups.join("")}`;
}

/** What the last paint built the list from, so a search narrows it without a paint. */
let lastInput: { document: PlotDocument; sheet: Sheet | null } | null = null;

export function renderMarkupsListHtml(input: { document: PlotDocument; sheet: Sheet | null }): string {
  lastInput = input;
  const rows = markRows(input.document);
  const strays = input.sheet ? strayHtml(input.document, input.sheet, outsideFrame(input.document, input.sheet)) : "";
  if (rows.length === 0) return `<div class="ml" data-markups>${strays}<div data-markup-body>${bodyHtml(input)}</div></div>`;
  const kinds = groupMarkRows(rows, "kind");
  // A kind or a person with nothing left in the set is no filter any more: it hid every row with no chip to turn off.
  for (const kind of filter.kinds) if (!rows.some((row) => row.kind === kind)) filter.kinds.delete(kind);
  const people = [...new Set(rows.map((row) => row.person))].sort((a, b) => a.localeCompare(b));
  if (!people.includes(filter.person)) filter.person = "";
  const chips = kinds.map((group) => {
    const kind = group.rows[0]!.kind;
    return `<button type="button" class="ml-chip" data-markup-kind="${esc(kind)}" aria-pressed="${filter.kinds.has(kind)}">${esc(group.label)} <span class="ml-n num">${group.rows.length.toLocaleString("en-US")}</span></button>`;
  });
  return `<div class="ml" data-markups>
    <div class="ml-filter">
      <label class="p-search">${icon("search", 14)}<input type="search" data-markup-search placeholder="Search annotations" value="${esc(filter.text)}" aria-label="Search annotations" autocomplete="off" spellcheck="false" /></label>${exportButton(input.document)}
    </div>
    <div class="ml-menus">${select("data-markup-by", "Group by", GROUPINGS, groupBy())}${people.length > 1 ? select("data-markup-person", "By", [["", "Everyone"], ...people.map((one) => [one, one] as const)], filter.person) : ""}</div>
    ${chips.length > 1 ? `<div class="ml-chips" role="group" aria-label="Show kinds">${chips.join("")}</div>` : ""}
    ${strays}
    <div data-markup-body>${bodyHtml(input)}</div>
  </div>`;
}

/** Show what the filter keeps, in place, so typing never loses focus. */
export function applyMarkupFilter(root: ParentNode = document): void {
  const list = root.querySelector<HTMLElement>("[data-markups]");
  const body = list?.querySelector<HTMLElement>("[data-markup-body]");
  if (!list || !body || !lastInput) return;
  body.innerHTML = bodyHtml(lastInput);
  for (const chip of list.querySelectorAll<HTMLElement>("[data-markup-kind]")) chip.setAttribute("aria-pressed", String(filter.kinds.has(chip.dataset.markupKind ?? "")));
}

async function copyWords(words: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(words);
    say("Copied the text");
  } catch {
    say("Your browser didn't let Plot copy the text", "error");
  }
}

let bound = false;
/** The row a Shift+click in the Markups list runs from. */
let anchor = "";

export function bindMarkupsPanel(): void {
  if (bound) return;
  bound = true;
  // A repaint keeps the History panel's current step in view. Once a frame at most.
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      revealCurrentStep();
    });
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener("input", (event) => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.matches("[data-markup-search]")) {
      filter.text = target.value;
      applyMarkupFilter();
    } else if (target instanceof HTMLSelectElement && target.matches("[data-markup-by]")) {
      filter.by = GROUPINGS.find(([id]) => id === target.value)?.[0] ?? "kind";
      try {
        localStorage.setItem(GROUP_KEY, filter.by);
      } catch {
        // Kept for this visit only.
      }
      applyMarkupFilter();
    } else if (target instanceof HTMLSelectElement && target.matches("[data-markup-person]")) {
      filter.person = target.value;
      applyMarkupFilter();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement && event.target.matches("[data-markup-search]")) event.stopPropagation();
  }, true);
  document.addEventListener("contextmenu", (event) => {
    const row = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-markup]") : null;
    const id = row?.dataset.markup;
    const page = row?.dataset.markupSheet ?? "";
    if (!row || !id) return;
    event.preventDefault();
    const shape = lastInput?.document.sections.flatMap((section) => section.sheets).find((sheet) => sheet.id === page)?.shapes.find((one) => one.id === id);
    const words = shape ? fullText(shape) : "";
    // Shift+F10 sends no spot of its own.
    const box = row.getBoundingClientRect();
    const [x, y] = event.clientX || event.clientY ? [event.clientX, event.clientY] : [box.left + 16, box.bottom];
    openManageMenu(x, y, [
      { label: "Go to mark", run: () => { anchor = id; goToMarks.peek()?.(page, [id]); } },
      ...(words ? [{ label: "Copy text", run: () => void copyWords(words) }] : []),
    ]);
  });
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const chip = target?.closest<HTMLElement>("[data-markup-kind]")?.dataset.markupKind;
    const fold = target?.closest<HTMLElement>("[data-markup-fold]")?.dataset.markupFold;
    if (chip !== undefined || fold !== undefined || target?.closest("[data-markup-clear]")) {
      const flip = (set: Set<string>, key: string): void => void (set.delete(key) || set.add(key));
      if (chip !== undefined) flip(filter.kinds, chip);
      else if (fold !== undefined) flip(filter.shut, fold);
      else {
        filter.text = "";
        filter.person = "";
        filter.kinds.clear();
        const field = document.querySelector<HTMLInputElement>("[data-markup-search]");
        const person = document.querySelector<HTMLSelectElement>("[data-markup-person]");
        if (field) field.value = "";
        if (person) person.value = "";
        field?.focus();
      }
      applyMarkupFilter();
      if (fold !== undefined) document.querySelector<HTMLElement>(`[data-markup-fold="${CSS.escape(fold)}"]`)?.focus({ preventScroll: true });
      return;
    }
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
    const page = row.dataset.markupSheet ?? "";
    // Every file list: Ctrl or ⌘ adds a row to the pick or takes it out, Shift takes the rows from the last one
    // clicked to this one. A pick lives on one Page, so both keep to the rows of this one.
    const shown = [...document.querySelectorAll<HTMLElement>("[data-left-panel-host] [data-markup]")].filter((el) => el.dataset.markupSheet === page && el.getClientRects().length > 0);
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
    goToMarks.peek()?.(page, ids);
    // Pressed with Enter: the keys stay on the row, as in Bluebeam's list, so the arrows go on down
    // the list. They fell to the plan, where the next arrow nudged the markup (keys-only walk, fault 58).
    if (event.detail === 0) keepKeysOn(`[data-left-panel-host] [data-markup="${CSS.escape(id)}"]`);
  });
}
