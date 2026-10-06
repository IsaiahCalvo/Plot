import { OPEN_SCHEDULE_KINDS, type OpenScheduleKind } from "../document/schedule.ts";
import type { PlotDocument, Sheet } from "../document/model.ts";
import { holdsDevices } from "../document/sheet.ts";
import { planScaleOf } from "../document/enlarged-plans.ts";

/**
 * The split view's model (docs/ui/split-view/DESIGN.md), stolen from
 * react-mosaic and cut to the three shapes he asked for: left and right, top
 * and bottom, four. A layout is a mode, two ratios and one content per pane.
 * Pure: no DOM, so the tests run it as it is.
 */

export type SplitMode = "single" | "columns" | "rows" | "quad";

export const SPLIT_MODES: readonly SplitMode[] = ["single", "columns", "rows", "quad"];

export type PaneContent =
  | { readonly kind: "sheet"; readonly sheetId: string }
  | { readonly kind: "table"; readonly table: OpenScheduleKind }
  | { readonly kind: "empty" };

export type SplitLayout = {
  readonly mode: SplitMode;
  /** The left column's share of the width. */
  readonly ratioX: number;
  /** The top row's share of the height. */
  readonly ratioY: number;
  /** One per pane, in reading order. */
  readonly panes: readonly PaneContent[];
  /** The pane the desk works in. Always a Sheet pane. */
  readonly active: number;
};

export const RATIO_MIN = 0.2;
export const RATIO_MAX = 0.8;
/** A gutter is this wide; its hairline sits in the middle. */
export const GUTTER_PX = 5;
/** Arrow keys on a gutter move it this far; Shift four times as far. */
export const RATIO_STEP = 0.02;

export const SINGLE: SplitLayout = { mode: "single", ratioX: 0.5, ratioY: 0.5, panes: [{ kind: "empty" }], active: 0 };

export function paneCount(mode: SplitMode): number {
  return mode === "single" ? 1 : mode === "quad" ? 4 : 2;
}

export function clampRatio(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.min(RATIO_MAX, Math.max(RATIO_MIN, value));
}

export function sameContent(a: PaneContent, b: PaneContent): boolean {
  if (a.kind === "sheet" && b.kind === "sheet") return a.sheetId === b.sheetId;
  if (a.kind === "table" && b.kind === "table") return a.table === b.table;
  return a.kind === b.kind;
}

export type Rect = { readonly x: number; readonly y: number; readonly w: number; readonly h: number };

/** Each pane's box inside an area, gutters taken out. Reading order. */
export function paneRects(layout: Pick<SplitLayout, "mode" | "ratioX" | "ratioY">, area: Rect, gutter = GUTTER_PX): Rect[] {
  const { mode } = layout;
  if (mode === "single") return [area];
  const leftW = Math.round((area.w - gutter) * clampRatio(layout.ratioX));
  const topH = Math.round((area.h - gutter) * clampRatio(layout.ratioY));
  const right = { x: area.x + leftW + gutter, w: area.w - leftW - gutter };
  const bottom = { y: area.y + topH + gutter, h: area.h - topH - gutter };
  if (mode === "columns") {
    return [
      { x: area.x, y: area.y, w: leftW, h: area.h },
      { x: right.x, y: area.y, w: right.w, h: area.h },
    ];
  }
  if (mode === "rows") {
    return [
      { x: area.x, y: area.y, w: area.w, h: topH },
      { x: area.x, y: bottom.y, w: area.w, h: bottom.h },
    ];
  }
  return [
    { x: area.x, y: area.y, w: leftW, h: topH },
    { x: right.x, y: area.y, w: right.w, h: topH },
    { x: area.x, y: bottom.y, w: leftW, h: bottom.h },
    { x: right.x, y: bottom.y, w: right.w, h: bottom.h },
  ];
}

/** The insets that shrink the work area to one pane's box (the desk's margins). */
export function insetsFor(area: Rect, pane: Rect): { top: number; right: number; bottom: number; left: number } {
  return {
    top: Math.max(0, Math.round(pane.y - area.y)),
    left: Math.max(0, Math.round(pane.x - area.x)),
    right: Math.max(0, Math.round(area.x + area.w - (pane.x + pane.w))),
    bottom: Math.max(0, Math.round(area.y + area.h - (pane.y + pane.h))),
  };
}

/** Every Sheet id in the job, in set order. */
export function sheetIdsOf(document: PlotDocument): string[] {
  return document.sections.flatMap((section) => section.sheets.map((sheet) => sheet.id));
}

/** The Sheet that follows `after` in the set, skipping `taken`; wraps; null if none is left. */
function nextSheet(ids: readonly string[], after: string | null, taken: ReadonlySet<string>): string | null {
  const start = after ? ids.indexOf(after) : -1;
  for (let step = 1; step <= ids.length; step += 1) {
    const id = ids[(start + step + ids.length) % ids.length];
    if (id && !taken.has(id)) return id;
  }
  return null;
}

export type SplitContext = {
  /** Every Sheet id in the job, in set order. */
  readonly sheetIds: readonly string[];
  /** The Sheet the desk has open; the active pane always shows it. */
  readonly openSheetId: string | null;
};

function takenSheets(panes: readonly PaneContent[]): Set<string> {
  return new Set(panes.flatMap((pane) => (pane.kind === "sheet" ? [pane.sheetId] : [])));
}

/** Fill `panes` up to `count` with the next Sheets in the set, then empties. */
function fillPanes(panes: readonly PaneContent[], count: number, ctx: SplitContext): PaneContent[] {
  const out = panes.slice(0, count);
  let last = ctx.openSheetId;
  while (out.length < count) {
    const next = nextSheet(ctx.sheetIds, last, takenSheets(out));
    out.push(next ? { kind: "sheet", sheetId: next } : { kind: "empty" });
    if (next) last = next;
  }
  return out;
}

/**
 * Another split. The panes that survive keep their content: one to two adds
 * the next Sheet, two to four adds the two after it, four to two keeps the
 * active pane and the first other pane with something in it.
 */
export function withMode(layout: SplitLayout, mode: SplitMode, ctx: SplitContext): SplitLayout {
  const open: PaneContent = ctx.openSheetId ? { kind: "sheet", sheetId: ctx.openSheetId } : layout.panes[layout.active] ?? { kind: "empty" };
  if (mode === "single") return { ...layout, mode, panes: [open], active: 0 };
  const current = layout.mode === "single" ? [open] : layout.panes.map((pane, index) => (index === layout.active ? open : pane));
  const count = paneCount(mode);
  if (current.length <= count) {
    return { ...layout, mode, panes: fillPanes(current, count, ctx), active: Math.min(layout.mode === "single" ? 0 : layout.active, count - 1) };
  }
  const other = current.findIndex((pane, index) => index !== layout.active && pane.kind !== "empty");
  const keep = [layout.active, other >= 0 ? other : current.findIndex((_pane, index) => index !== layout.active)].sort((a, b) => a - b);
  return { ...layout, mode, panes: fillPanes(keep.map((index) => current[index]!), count, ctx), active: keep.indexOf(layout.active) };
}

/**
 * Bring a layout in line with the job: the active pane shows the desk's Sheet,
 * a Sheet no longer in the job leaves its pane empty, and the pane count
 * matches the mode.
 */
export function reconcile(layout: SplitLayout, ctx: SplitContext): SplitLayout {
  const known = new Set(ctx.sheetIds);
  const count = paneCount(layout.mode);
  const active = Math.min(Math.max(0, layout.active), count - 1);
  const panes: PaneContent[] = [];
  for (let index = 0; index < count; index += 1) {
    const pane = layout.panes[index] ?? { kind: "empty" };
    if (index === active && ctx.openSheetId) panes.push({ kind: "sheet", sheetId: ctx.openSheetId });
    else if (pane.kind === "sheet" && !known.has(pane.sheetId)) panes.push({ kind: "empty" });
    else panes.push(pane);
  }
  const same = active === layout.active && panes.length === layout.panes.length && panes.every((pane, index) => sameContent(pane, layout.panes[index]!));
  return same ? layout : { ...layout, panes, active };
}

/** Put content in a pane. The active pane is the desk: a table can't go there. */
export function withPaneContent(layout: SplitLayout, index: number, content: PaneContent): SplitLayout {
  if (index < 0 || index >= layout.panes.length) return layout;
  if (index === layout.active && content.kind !== "sheet") return layout;
  return { ...layout, panes: layout.panes.map((pane, at) => (at === index ? content : pane)) };
}

/** Work in another pane. Only a Sheet pane can take the desk. */
export function withActive(layout: SplitLayout, index: number): SplitLayout {
  const pane = layout.panes[index];
  if (!pane || pane.kind !== "sheet" || index === layout.active) return layout;
  return { ...layout, active: index };
}

/** Close one pane: four goes to two, two goes to one view. */
export function withoutPane(layout: SplitLayout, index: number, ctx: SplitContext): SplitLayout {
  if (layout.mode === "single" || index < 0 || index >= layout.panes.length) return layout;
  if (layout.mode !== "quad") return withMode(layout, "single", ctx);
  const others = layout.panes.map((pane, at) => ({ pane, at })).filter(({ at }) => at !== index && at !== layout.active);
  const second = (others.find(({ pane }) => pane.kind !== "empty") ?? others[0])!.at;
  const keep = index === layout.active ? [second] : [layout.active, second].sort((a, b) => a - b);
  const panes = keep.map((at) => layout.panes[at]!);
  if (index === layout.active) return withMode({ ...layout, mode: "single", panes, active: 0 }, "columns", ctx);
  return { ...layout, mode: "columns", panes, active: keep.indexOf(layout.active) };
}

/**
 * A table into a pane of its own (the strip's "Open in a pane"): one view
 * splits top and bottom with the table below; two panes put it in the other
 * pane; four put it bottom right, or bottom left when that is the desk.
 */
export function withTable(layout: SplitLayout, table: OpenScheduleKind, ctx: SplitContext): SplitLayout {
  const content: PaneContent = { kind: "table", table };
  if (layout.mode !== "single" && layout.panes.some((pane) => sameContent(pane, content))) return layout;
  if (layout.mode === "single") return withPaneContent(withMode({ ...layout, ratioY: 0.6 }, "rows", ctx), 1, content);
  const target = layout.mode === "quad" ? (layout.active === 3 ? 2 : 3) : layout.active === 0 ? 1 : 0;
  return withPaneContent(layout, target, content);
}

// --- saving the layout: per job, per browser ------------------------------

export const SPLIT_KEY_PREFIX = "plot.split.v1:";

export function splitKey(jobPath: string): string {
  return `${SPLIT_KEY_PREFIX}${jobPath}`;
}

function parseContent(raw: unknown): PaneContent | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  if (value.kind === "empty") return { kind: "empty" };
  if (value.kind === "sheet" && typeof value.sheetId === "string" && value.sheetId) return { kind: "sheet", sheetId: value.sheetId };
  if (value.kind === "table" && typeof value.table === "string" && (OPEN_SCHEDULE_KINDS as readonly string[]).includes(value.table)) {
    return { kind: "table", table: value.table as OpenScheduleKind };
  }
  return null;
}

/** A saved layout, or null for anything malformed. Never throws. */
export function parseLayout(text: string | null | undefined): SplitLayout | null {
  if (!text) return null;
  try {
    const raw = JSON.parse(text) as Record<string, unknown>;
    if (!raw || typeof raw !== "object" || !SPLIT_MODES.includes(raw.mode as SplitMode) || !Array.isArray(raw.panes)) return null;
    const mode = raw.mode as SplitMode;
    const panes = raw.panes.map(parseContent);
    if (panes.length !== paneCount(mode) || panes.some((pane) => pane === null)) return null;
    const active = typeof raw.active === "number" && Number.isInteger(raw.active) && raw.active >= 0 && raw.active < panes.length ? raw.active : 0;
    return { mode, ratioX: clampRatio(Number(raw.ratioX)), ratioY: clampRatio(Number(raw.ratioY)), panes: panes as PaneContent[], active };
  } catch {
    return null;
  }
}

export function serializeLayout(layout: SplitLayout): string {
  return JSON.stringify({ mode: layout.mode, ratioX: layout.ratioX, ratioY: layout.ratioY, panes: layout.panes, active: layout.active });
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStore(): Store | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** The layout he left this job in, in this browser, or null. Never throws. */
export function readLayout(jobPath: string, storage: Store | null = browserStore()): SplitLayout | null {
  try {
    return parseLayout(storage?.getItem(splitKey(jobPath)));
  } catch {
    return null;
  }
}

/** Keep the layout for next time. One view is not kept: it is the default. */
export function writeLayout(jobPath: string, layout: SplitLayout, storage: Store | null = browserStore()): void {
  try {
    if (layout.mode === "single") storage?.removeItem(splitKey(jobPath));
    else storage?.setItem(splitKey(jobPath), serializeLayout(layout));
  } catch {
    // Storage blocked: the split still works now; next time starts at one view.
  }
}

/**
 * Zoom plans together (Bluebeam's Sync): plan panes whose key matches move as
 * one. The key is the paper size and the plan's scale, so the same paper
 * point is the same spot on each floor. Null for anything that is not a plan
 * with a scale: it keeps its own zoom.
 */
export function planSyncKey(sheet: Sheet): string | null {
  if (!holdsDevices(sheet)) return null;
  const scale = planScaleOf(sheet);
  if (!scale) return null;
  return `${sheet.template.paper.widthIn}x${sheet.template.paper.heightIn}@${scale.toPrecision(6)}`;
}

export const SYNC_KEY = "plot.split.sync.v1";

/** Whether plan panes zoom together, in this browser. Off unless he turned it on. Never throws. */
export function readSync(storage: Store | null = browserStore()): boolean {
  try {
    return storage?.getItem(SYNC_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeSync(on: boolean, storage: Store | null = browserStore()): void {
  try {
    if (on) storage?.setItem(SYNC_KEY, "1");
    else storage?.removeItem(SYNC_KEY);
  } catch {
    // Storage blocked: the choice holds until the page reloads.
  }
}

/** F6 and Shift+F6: the next or previous pane, wrapping. */
export function stepPane(count: number, current: number, direction: 1 | -1): number {
  if (count <= 0) return 0;
  return (((current + direction) % count) + count) % count;
}
