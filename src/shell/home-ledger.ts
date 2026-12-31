/**
 * KAL-907 round 4 (Dec 16): the parts of Survey's Documents list Plot did
 * not have (Survey: src/home/homeLibrary.js, HomeLibraryBits.jsx,
 * DocumentsLedger.jsx). Pure helpers and markup only, so they test in node;
 * main.ts keeps the state and binds them.
 *
 * - Columns: File, Project, Created, Last opened, Last edited, Size, Labels,
 *   shown or hidden from the Filter popover, saved per device under the key
 *   the three apps share (`kalvoe.home.columns`), and dropped one at a time
 *   as the list narrows, in Survey's order (homeLedgerColumns).
 * - Views: Survey's view switcher, Tiles, Compact, Medium and Large list,
 *   saved per device.
 * - Filter: Show, Project, Labels, Edited and Columns in a 300px popover
 *   opened by the Filter button between the file count and Select.
 * - Labels: your own labels on documents (row chips, the label popover,
 *   the rail's Labels group, search by label).
 * - Select mode: the 32px check column, select all, a shift-click range and
 *   the bulk bar (Download, Labels, Archive).
 */
import { dateWords, daysApart } from "../vendor/survey-feel/utils/dateWords.js";
import { icon } from "./icons.ts";

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

type Store = Pick<Storage, "getItem" | "setItem"> | null | undefined;

function storage(): Store {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Columns                                                             */
/* ------------------------------------------------------------------ */

/** The columns that can be shown or hidden. File is always there. */
/** Owner shows in a project's own files only; the Filter does not offer it (KAL-1001). */
export type HomeColumn = "owner" | "project" | "opened" | "created" | "edited" | "size" | "labels";

/** Their order in a row, Survey's (homeLedgerColumns): Project, Last opened, Created, Last edited, Size, Labels. */
export const COLUMN_ORDER: readonly HomeColumn[] = ["project", "opened", "created", "edited", "size", "labels"];

/** Their order in the Filter, Survey's: Created before Last opened. */
const FILTER_COLUMNS: readonly HomeColumn[] = ["project", "created", "opened", "edited", "size", "labels"];

export const COLUMN_LABEL: Readonly<Record<HomeColumn | "file", string>> = {
  file: "File",
  owner: "Owner",
  project: "Project",
  opened: "Last opened",
  created: "Created",
  edited: "Last edited",
  size: "Size",
  labels: "Labels",
};

/** The Columns section's one-line explainers (spec round 4, 2). */
export const COLUMN_HINT: Readonly<Partial<Record<HomeColumn | "file", string>>> = {
  created: "When the file was added",
  opened: "When you last opened it",
};

/** The same default set in all three apps: File, Project, Last opened, Last edited, Size, Labels (Created off). */
export const DEFAULT_COLUMNS: readonly HomeColumn[] = ["project", "opened", "edited", "size", "labels"];

export const COLUMNS_KEY = "kalvoe.home.columns";

/** The saved columns: a JSON array of visible keys ("file" may be in it; it is always shown). */
export function readColumns(store: Store = storage()): HomeColumn[] {
  try {
    const raw: unknown = JSON.parse(store?.getItem(COLUMNS_KEY) ?? "null");
    if (!Array.isArray(raw)) return [...DEFAULT_COLUMNS];
    return COLUMN_ORDER.filter((key) => raw.includes(key));
  } catch {
    return [...DEFAULT_COLUMNS];
  }
}

export function writeColumns(columns: readonly HomeColumn[], store: Store = storage()): void {
  try {
    store?.setItem(COLUMNS_KEY, JSON.stringify(["file", ...COLUMN_ORDER.filter((key) => columns.includes(key))]));
  } catch {
    // Private mode: the choice holds for this visit.
  }
}

export function toggleColumn(columns: readonly HomeColumn[], key: HomeColumn): HomeColumn[] {
  return columns.includes(key) ? columns.filter((each) => each !== key) : COLUMN_ORDER.filter((each) => each === key || columns.includes(each));
}

/** Survey's widths (homeLibrary.js COLUMN_WIDTH), and the order they drop in as the list narrows. */
export const COLUMN_WIDTH: Readonly<Record<HomeColumn, number>> = { owner: 120, project: 120, opened: 108, created: 104, edited: 110, size: 72, labels: 156 };
/** A project's own files: Owner and Edited 90px, 12px apart (Survey's project page). */
const PROJECT_COLUMN_WIDTH: Readonly<Partial<Record<HomeColumn, number>>> = { owner: 102, edited: 90 };
export const DROP_ORDER: readonly HomeColumn[] = ["owner", "size", "created", "project", "edited", "labels", "opened"];
/** Check, More and the row's 2px left edge. */
const FIXED = 32 + 36 + 2;
export const NAME_MIN = 160;

/**
 * The list's columns for the room it has: the visible ones, dropped one at a
 * time in Survey's order until the name keeps 160px and the row's More stays
 * on screen. The template names each column's lines, so a button laid over a
 * row (the check, the labels cell) finds its column by name.
 */
export function homeLedgerColumns(input: { width?: number; visible?: readonly HomeColumn[]; thumb?: number; project?: boolean } = {}): { keys: HomeColumn[]; template: string } {
  const thumb = input.thumb ?? DENSITY_ROW.medium.thumb;
  const visible = (["owner", ...COLUMN_ORDER] as const).filter((key) => (input.visible ?? DEFAULT_COLUMNS).includes(key));
  const shown = new Set(visible);
  const need = () => FIXED + thumb + 24 + NAME_MIN + [...shown].reduce((sum, key) => sum + COLUMN_WIDTH[key], 0);
  const width = input.width ?? 0;
  if (width > 0) {
    for (const key of DROP_ORDER) {
      if (need() <= width) break;
      shown.delete(key);
    }
  }
  const keys = visible.filter((key) => shown.has(key));
  // A project's own files stand in Survey's narrower columns (.projects-file-grid).
  const tracks = [
    ["check", input.project ? "40px" : "32px"],
    ["thumb", input.project ? "48px" : `${thumb + 24}px`],
    ["file", input.project ? "minmax(0, 2fr)" : `minmax(${NAME_MIN}px, 2fr)`],
    ...keys.map((key) => [key, `${input.project ? PROJECT_COLUMN_WIDTH[key] ?? COLUMN_WIDTH[key] : COLUMN_WIDTH[key]}px`] as const),
    ["more", input.project ? "50px" : "36px"],
  ] as const;
  // Neighbouring lines share one bracket ("[check-end thumb-start]"): two
  // brackets in a row are not valid CSS, and the browser then drops the whole
  // template and stacks every cell in one column.
  const template = tracks
    .map(([name, size], i) => `${i === 0 ? `[${name}-start] ` : ""}${size} [${name}-end${i < tracks.length - 1 ? ` ${tracks[i + 1]?.[0]}-start` : ""}]`)
    .join(" ");
  return { keys, template };
}

/* ------------------------------------------------------------------ */
/* Views                                                               */
/* ------------------------------------------------------------------ */

export type HomeDensity = "tiles" | "compact" | "medium" | "large";

/** Survey's view menu (homeLibrary.js LIST_DENSITIES), in its order. */
export const LIST_DENSITIES: readonly (readonly [HomeDensity, string])[] = [
  ["large", "Large list"],
  ["medium", "Medium list"],
  ["compact", "Compact list"],
  ["tiles", "Tiles"],
];

/** A row's picture height, the name cell's padding and the row's height, Survey's DENSITY_ROW. */
export const DENSITY_ROW: Readonly<Record<Exclude<HomeDensity, "tiles">, { thumb: number; pad: number; height: number }>> = {
  large: { thumb: 46, pad: 18, height: 76 },
  medium: { thumb: 30, pad: 12, height: 50 },
  compact: { thumb: 18, pad: 6, height: 32 },
};

export const LIST_VIEW_KEY = "plot.home.listView";

export function readListView(store: Store = storage()): HomeDensity {
  try {
    const parsed = JSON.parse(store?.getItem(LIST_VIEW_KEY) ?? "null") as { density?: unknown } | null;
    return LIST_DENSITIES.some(([key]) => key === parsed?.density) ? parsed!.density as HomeDensity : "medium";
  } catch {
    return "medium";
  }
}

export function writeListView(density: HomeDensity, store: Store = storage()): void {
  try {
    store?.setItem(LIST_VIEW_KEY, JSON.stringify({ density }));
  } catch {
    // Private mode.
  }
}

export function densityRow(density: HomeDensity): { thumb: number; pad: number; height: number } {
  return density === "tiles" ? DENSITY_ROW.medium : DENSITY_ROW[density];
}

/** The picked order stays on this device, as Survey's (homeLibrary.js HOME_SORT_KEY): the same key and words in all three apps. */
export const HOME_SORT_KEY = "kalvoe.home.sort";
const SORT_KEYS = ["name", "project", "opened", "created", "edited", "pages", "size"] as const;
export type SavedSort = { key: (typeof SORT_KEYS)[number]; dir: "asc" | "desc" };

export function readHomeSort(store: Store = storage()): SavedSort {
  try {
    const saved = JSON.parse(store?.getItem(HOME_SORT_KEY) ?? "null") as { key?: unknown; dir?: unknown } | null;
    const key = SORT_KEYS.find((each) => each === saved?.key);
    if (key && (saved?.dir === "asc" || saved?.dir === "desc")) return { key, dir: saved.dir };
  } catch {
    // Private mode, or not our JSON.
  }
  return { key: "edited", dir: "desc" };
}

export function writeHomeSort(sort: SavedSort, store: Store = storage()): void {
  try {
    store?.setItem(HOME_SORT_KEY, JSON.stringify(sort));
  } catch {
    // Private mode: the choice holds for this visit.
  }
}

/** Survey's ListViewButton: a 24px icon button at the column head's right end, and its menu. */
export function viewButtonHtml(density: HomeDensity): string {
  const items = LIST_DENSITIES.map(([key, label]) =>
    `<button type="button" role="menuitemradio" aria-checked="${density === key}" class="home-menu-item home-view-item" data-home-density="${key}"><span class="home-view-check">${density === key ? icon("sCheck", 12) : ""}</span><span>${label}</span></button>`).join("");
  return `<span class="home-view-button"><button type="button" class="home-icon-btn home-view-trigger" data-home-menu data-home-view-button aria-haspopup="menu" aria-expanded="false" aria-label="List view" data-tip="List view">${icon(density === "tiles" ? "sPages" : "sListView", 14)}</button><div class="home-menu home-view-menu" role="menu" aria-label="List view" hidden><span class="home-menu-glide" aria-hidden="true"><span class="home-menu-glide-bar"></span></span>${items}</div></span>`;
}

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

const ago = (count: number, one: string): string => `${count} ${one}${count === 1 ? "" : "s"} ago`;

/** Survey's relative time (homeLibrary.js relativeTime): "Just now", "3 mins ago", "Yesterday", "3 weeks ago", then the date after a year. */
export function relativeTime(iso: string | undefined | null, now = Date.now()): string {
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t) || t <= 0) return "";
  const diff = Math.max(0, now - t);
  const min = Math.floor(diff / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min${min === 1 ? "" : "s"} ago`;
  const hours = Math.floor(min / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = daysApart(t, now);
  if (days <= 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 30) return ago(Math.floor(days / 7), "week");
  if (days < 365) return ago(Math.max(1, Math.floor(days / 30.44)), "month");
  return dateWords(new Date(t), undefined, { month: "short", day: "numeric", year: "numeric" });
}

/* ------------------------------------------------------------------ */
/* Labels                                                              */
/* ------------------------------------------------------------------ */

export const LABEL_MAX_LENGTH = 40;

/** Survey's parseTagInput: comma-separated, trimmed, no empties or repeats (any case), 40 letters at most. */
export function parseLabelInput(text: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const piece of String(text || "").split(",")) {
    const label = piece.replace(/\s+/g, " ").trim().slice(0, LABEL_MAX_LENGTH).trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(label);
  }
  return out;
}

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });

export function hasLabel(labels: readonly string[] | undefined, label: string): boolean {
  const key = label.toLowerCase();
  return (labels ?? []).some((each) => each.toLowerCase() === key);
}

/** The rail's Labels group: each label once with how many listed documents carry it, a to z. */
export function labelCounts(labelsOf: ReadonlyMap<string, readonly string[]>, keys: readonly string[]): { label: string; count: number }[] {
  const counts = new Map<string, number>();
  const names = new Map<string, string>();
  for (const key of keys) {
    for (const label of labelsOf.get(key) ?? []) {
      const lower = label.toLowerCase();
      counts.set(lower, (counts.get(lower) ?? 0) + 1);
      if (!names.has(lower)) names.set(lower, label);
    }
  }
  return [...counts.keys()].map((lower) => ({ label: names.get(lower)!, count: counts.get(lower)! })).sort((a, b) => byName(a.label, b.label));
}

/** Every label in use, a to z: the label popover's chips. */
export function allLabels(labelsOf: ReadonlyMap<string, readonly string[]>): string[] {
  return labelCounts(labelsOf, [...labelsOf.keys()]).map((row) => row.label);
}

/** Labels kept per person on this device, keyed by document (a job's path, or remote:<id>). */
export type LabelBook = Record<string, string[]>;

export function addLabels(book: LabelBook, keys: readonly string[], labels: readonly string[]): LabelBook {
  const next: LabelBook = { ...book };
  for (const key of keys) {
    const have = next[key] ?? [];
    const add = labels.filter((label) => !hasLabel(have, label));
    if (add.length) next[key] = [...have, ...add];
  }
  return next;
}

export function removeLabel(book: LabelBook, keys: readonly string[], label: string): LabelBook {
  const next: LabelBook = { ...book };
  for (const key of keys) {
    const kept = (next[key] ?? []).filter((each) => each.toLowerCase() !== label.toLowerCase());
    if (kept.length) next[key] = kept;
    else delete next[key];
  }
  return next;
}

/**
 * A row's Labels cell (Survey's TagCell): up to two chips (one in Compact),
 * then "+N", or "Add label" with the tag glyph when it has none. It is laid
 * over the row in the Labels column (a button can't hold a button).
 */
export function labelCellHtml(key: string, labels: readonly string[], compact = false, name = ""): string {
  const shown = labels.slice(0, compact ? 1 : 2);
  const more = labels.length - shown.length;
  const inner = labels.length
    ? `${shown.map((label) => `<span class="home-label-chip">${esc(label)}</span>`).join("")}${more > 0 ? `<span class="home-label-chip is-more">+${more}</span>` : ""}`
    : `${icon("sTag", 12)}<span>Add label</span>`;
  const aria = labels.length ? `Labels${name ? ` for ${name}` : ""}: ${labels.join(", ")}. Edit labels` : `Add label${name ? ` to ${name}` : ""}`;
  return `<button type="button" class="home-label-cell${labels.length ? "" : " is-empty"}" data-home-labels="${esc(key)}" aria-label="${esc(aria)}">${inner}</button>`;
}

/**
 * The label popover (Survey's TagPopover): the document's name (or "N
 * documents"), a field for new labels with its + button, then every label
 * in use as a chip that puts it on or takes it off. 300px, 12px in.
 */
export function labelPopoverHtml(input: { title: string; known: readonly string[]; on: (label: string) => boolean }): string {
  const chips = input.known.length
    ? `<div class="home-label-pop-chips" role="group" aria-label="Your labels">${input.known.map((label) => {
      const on = input.on(label);
      return `<button type="button" class="home-label-chip is-toggle${on ? " is-on" : ""}" aria-pressed="${on}" data-home-label-toggle="${esc(label)}">${esc(label)}</button>`;
    }).join("")}</div>`
    : `<p class="home-label-pop-empty">Labels you add show here, ready to reuse.</p>`;
  return `<div class="home-pop home-label-pop" role="dialog" aria-label="Labels for ${esc(input.title)}" data-home-label-pop>
    <div class="home-label-pop-title">${esc(input.title)}</div>
    <form class="home-label-pop-field" data-home-label-form>
      <input type="text" data-kind="name" name="labels" placeholder="Separate labels with commas" aria-label="New labels" maxlength="400" autocomplete="off" spellcheck="false" />
      <button type="submit" class="home-icon-btn" aria-label="Add labels" disabled>${icon("sPlus", 14)}</button>
    </form>
    ${chips}
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Filter                                                              */
/* ------------------------------------------------------------------ */

export type EditedWithin = "any" | "today" | "7d" | "30d";

export const EDITED_CHOICES: readonly (readonly [EditedWithin, string])[] = [
  ["any", "Any time"],
  ["today", "Today"],
  ["7d", "Last 7 days"],
  ["30d", "Last 30 days"],
];

export type HomeFilter = {
  readonly projects: readonly string[];
  readonly labels: readonly string[];
  readonly edited: EditedWithin;
};

export const NO_FILTER: HomeFilter = { projects: [], labels: [], edited: "any" };

/** The Filter button's count: each project, each label, a Show other than All files and an Edited other than Any time. */
export function filterCount(filter: HomeFilter, show: string = "all"): number {
  return filter.projects.length + filter.labels.length + (filter.edited === "any" ? 0 : 1) + (show === "all" ? 0 : 1);
}

/** Edited today, or within 7 or 30 days of now. */
export function editedWithin(iso: string | undefined, within: EditedWithin, now = Date.now()): boolean {
  if (within === "any") return true;
  const t = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(t)) return false;
  if (within === "today") return new Date(t).toDateString() === new Date(now).toDateString();
  return now - t <= (within === "7d" ? 7 : 30) * 86_400_000;
}

/** Does a document pass the filter (its project, any of the picked labels, its Last edited)? */
export function passesFilter(doc: { projectKey: string; labels: readonly string[]; modifiedAt?: string }, filter: HomeFilter, now = Date.now()): boolean {
  if (filter.projects.length && !filter.projects.includes(doc.projectKey)) return false;
  if (filter.labels.length && !filter.labels.some((label) => hasLabel(doc.labels, label))) return false;
  return editedWithin(doc.modifiedAt, filter.edited, now);
}

/** Search matches the name or the project, or any label, as Survey's "Search documents and labels". */
export function matchesHomeSearch(text: string, labels: readonly string[], query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = `${text} ${labels.join(" ")}`.toLowerCase();
  return words.every((word) => hay.includes(word));
}

/** The Filter button: a 24px funnel; with a filter on, the count in a 14px pill and the glyph in the body ink. */
export function filterButtonHtml(input: { count: number; open?: boolean; disabled?: boolean }): string {
  const on = input.count > 0;
  return `<button type="button" class="home-icon-btn home-count-btn home-filter-btn${on ? " is-on" : ""}" data-home-filter-button aria-haspopup="dialog" aria-expanded="${Boolean(input.open)}" aria-label="${on ? `Filter documents, ${input.count} on` : "Filter documents"}" data-tip="Filter"${input.disabled ? " disabled" : ""}>${icon("sFilter", 16)}${on ? `<span class="home-filter-count num">${input.count}</span>` : ""}</button>`;
}

type FilterPopoverInput = {
  readonly show: string;
  readonly shows: readonly (readonly [string, string])[];
  readonly filter: HomeFilter;
  readonly projects: readonly { readonly key: string; readonly name: string }[];
  readonly labels: readonly string[];
  readonly columns: readonly HomeColumn[];
};

/**
 * The Filter popover (spec round 4, 2): Show, Project, Labels, Edited and
 * Columns, each under an 11px/600 heading with a one-line explainer, then
 * Clear filters. Plot has no Sheet or Review status, so those sections and
 * columns are not here.
 */
export function filterPopoverHtml(input: FilterPopoverInput): string {
  const section = (id: string, title: string, hint: string, body: string) =>
    `<section class="home-filter-section" aria-labelledby="home-filter-${id}"><h3 id="home-filter-${id}" class="home-filter-heading">${title}</h3><p class="home-filter-hint">${hint}</p>${body}</section>`;
  // Survey's options (homeLibrary.css .home-filter__option): the input kept for the keyboard and screen
  // readers, and a drawn 16px mark beside it (a round dot for a pick, a tick for a tick box), the words
  // 12px with an optional 11px hint under them.
  const radio = (name: string, value: string, label: string, checked: boolean) =>
    `<label class="home-filter-choice"><input type="radio" name="${name}" value="${esc(value)}"${checked ? " checked" : ""} data-home-filter-${name}="${esc(value)}" /><span class="home-filter-mark" aria-hidden="true"><span class="home-filter-dot"></span></span><span class="home-filter-choice-text"><span>${esc(label)}</span></span></label>`;
  const check = (attr: string, value: string, label: string, checked: boolean, extra = "", hint = "") =>
    `<label class="home-filter-choice"><input type="checkbox" value="${esc(value)}"${checked ? " checked" : ""} ${attr}="${esc(value)}"${extra} /><span class="home-filter-mark" aria-hidden="true">${icon("sCheck", 10)}</span><span class="home-filter-choice-text"><span>${esc(label)}</span>${hint ? `<span class="home-filter-choice-hint">${esc(hint)}</span>` : ""}</span></label>`;
  const show = section("show", "Show", "Which files: everything, or only what is shared.", `<div class="home-filter-choices">${input.shows.map(([value, label]) => radio("show", value, label, input.show === value)).join("")}</div>`);
  const project = section("project", "Project", "Only files in the projects you tick.", input.projects.length
    ? `<div class="home-filter-choices is-scroll">${input.projects.map((each) => check("data-home-filter-project", each.key, each.name, input.filter.projects.includes(each.key))).join("")}</div>`
    : `<p class="home-filter-none">No projects yet</p>`);
  const labels = section("labels", "Labels", "Files with any of the labels you pick.", input.labels.length
    ? `<div class="home-filter-chips">${input.labels.map((label) => {
      const on = hasLabel(input.filter.labels, label);
      return `<button type="button" class="home-label-chip is-toggle${on ? " is-on" : ""}" aria-pressed="${on}" data-home-filter-label="${esc(label)}">${esc(label)}</button>`;
    }).join("")}</div>`
    : `<p class="home-filter-none">No labels yet</p>`);
  const edited = section("edited", "Edited", "When the file was last changed.", `<div class="home-filter-choices">${EDITED_CHOICES.map(([value, label]) => radio("edited", value, label, input.filter.edited === value)).join("")}</div>`);
  const columns = section("columns", "Columns", "What the list shows. Kept on this device.", `<div class="home-filter-choices">${check("data-home-filter-column", "file", COLUMN_LABEL.file, true, " disabled")}${FILTER_COLUMNS.map((key) => check("data-home-filter-column", key, COLUMN_LABEL[key], input.columns.includes(key), "", COLUMN_HINT[key] ?? "")).join("")}</div>`);
  const any = filterCount(input.filter, input.show) > 0;
  return `<div class="home-pop home-filter-pop" role="dialog" aria-label="Filter documents" data-home-filter-pop>
    ${show}${project}${labels}${edited}${columns}
    <div class="home-filter-foot"><button type="button" class="home-text-btn" data-home-filter-clear${any ? "" : " disabled"}>Clear filters</button></div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Select mode                                                         */
/* ------------------------------------------------------------------ */

/** Survey's selection rules (documentSelection.js): one, toggle, or the run from the anchor (`run`); Select mode adds that run to the rest (`range`). */
export function nextSelection(input: { order: readonly string[]; selected: ReadonlySet<string>; anchor: string | null; id: string; mode: "toggle" | "range" | "run" | "only" }): { selected: Set<string>; anchor: string } {
  const { order, selected, anchor, id, mode } = input;
  if ((mode === "range" || mode === "run") && anchor && order.includes(anchor)) {
    const a = order.indexOf(anchor);
    const b = order.indexOf(id);
    const [from, to] = a < b ? [a, b] : [b, a];
    const next = mode === "run" ? new Set<string>() : new Set(selected);
    for (const each of order.slice(from, to + 1)) next.add(each);
    return { selected: next, anchor };
  }
  if (mode === "only") return { selected: new Set([id]), anchor: id };
  const next = new Set(selected);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return { selected: next, anchor: id };
}

/** The head's check: "true" all, "mixed" some, "false" none. */
export function headCheckState(order: readonly string[], selected: ReadonlySet<string>): "true" | "mixed" | "false" {
  const picked = order.filter((id) => selected.has(id)).length;
  if (!picked) return "false";
  return picked === order.length ? "true" : "mixed";
}

/** A 28px target round a 14px box (Survey's documents-row-check). */
export function checkBoxHtml(input: { state: "true" | "false" | "mixed"; label: string; attr: string }): string {
  const mark = input.state === "true" ? icon("sCheck", 10) : input.state === "mixed" ? `<span class="home-check-dash"></span>` : "";
  return `<button type="button" role="checkbox" aria-checked="${input.state}" class="home-check${input.state !== "false" ? " is-checked" : ""}" aria-label="${esc(input.label)}" ${input.attr}><span class="home-check-box" aria-hidden="true">${mark}</span></button>`;
}

/** Select (or Done while selecting): the 24px button after Filter. */
export function selectButtonHtml(input: { active: boolean; disabled?: boolean }): string {
  return `<button type="button" class="home-icon-btn home-count-btn home-select-btn${input.active ? " is-active" : ""}" data-home-select aria-pressed="${input.active}" aria-label="${input.active ? "Done" : "Select"}" data-tip="${input.active ? "Done" : input.disabled ? "Nothing to select" : "Select"}"${input.disabled && !input.active ? " disabled" : ""}>${icon(input.active ? "sListDone" : "sListChecks", 16)}</button>`;
}

/**
 * The bulk bar beside Done (Survey's SelectModeButtons, KAL-907 round 5
 * P18/P23): All or None as a 13/500 word, then Duplicate, Move, Copy, Share
 * and Delete, each a 28px icon with a 16px glyph, then ⋮ More with Download
 * and Add labels…; off with nothing selected, saying what is missing. Share
 * takes one document at a time in Plot.
 */
export function bulkBarHtml(input: { count: number; total: number; canArchive: boolean; canShare?: boolean }): string {
  const all = input.count > 0 && input.count === input.total;
  const off = input.count === 0;
  const button = (attr: string, glyph: Parameters<typeof icon>[0], label: string, empty: string, disabled = off, danger = false) =>
    `<button type="button" class="home-icon-btn home-count-btn${danger ? " is-danger" : ""}" ${attr} aria-label="${label}" data-tip="${off ? empty : label}"${disabled ? " disabled" : ""}>${icon(glyph, 16)}</button>`;
  const more = `<span class="home-menu-anchor">${button('data-home-menu data-home-bulk-more aria-haspopup="menu" aria-expanded="false"', "sMore", "More actions", "Select something first")}<div class="home-menu" role="menu" aria-label="More for the selected documents" hidden><span class="home-menu-glide" aria-hidden="true"><span class="home-menu-glide-bar"></span></span><button type="button" role="menuitem" class="home-menu-item" data-home-bulk-download>${icon("sDownload", 14)}<span>Download</span></button><button type="button" role="menuitem" class="home-menu-item" data-home-bulk-labels>${icon("sTag", 14)}<span>Add labels…</span></button><button type="button" role="menuitem" class="home-menu-item" data-home-bulk-export>${icon("sDownload", 14)}<span>Export list (CSV)</span></button></div></span>`;
  return `<span class="home-bulk-bar" role="toolbar" aria-label="Selected documents">
    <button type="button" class="home-icon-btn home-count-btn is-word" data-home-select-all aria-label="${all ? "Select none" : "Select all"}"${input.total ? "" : " disabled"}>${all ? "None" : "All"}</button>
    ${button("data-home-bulk-duplicate", "sDuplicate", "Duplicate", "Select something to duplicate")}
    ${button("data-home-bulk-move", "sMoveTo", "Move", "Select something to move")}
    ${button("data-home-bulk-copy", "sCopy", "Copy", "Select something to copy")}
    ${input.canShare === false ? "" : button("data-home-bulk-share", "sShare", input.count > 1 ? "Share one document at a time" : "Share", "Select something to share", off || input.count > 1)}
    ${input.canArchive ? button("data-home-bulk-archive", "sTrash", "Delete", "Select something to delete", off, true) : ""}
    ${off ? "" : more}
  </span>`;
}
