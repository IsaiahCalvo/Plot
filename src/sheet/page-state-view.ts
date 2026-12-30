import type { PlotDocument } from "../document/model.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { jobKey, sameJob } from "../document/job-key.ts";
import { artGeneration, artReady } from "../document/typical-gen/art.ts";
import { isPatchingSheet } from "../document/patching.ts";
import { isDetailSheet } from "../document/detail-sheets.ts";
import { isFrontSheet } from "../document/front-sheets.ts";
import { isRiserSheet } from "../document/riser/riser-sheets.ts";
import { isSetScheduleSheet } from "../document/set-schedules/sheets.ts";
import { drawSource } from "../document/recipes/page-state.ts";
import { livePage } from "../document/recipes/out-of-date.ts";
import { markDiff, pageChanges, type PageChange } from "../document/recipes/compare.ts";
import type { PageMark } from "../document/recipes/page-marks.ts";
import { markBounds } from "../document/recipes/page-mark-groups.ts";
import { cloudBorderD } from "../document/cloud-border.ts";
import { LAYER_SHAPES } from "../document/layers.ts";
import { renderPatchingTableSvg } from "./patching-table.ts";
import { renderDetailSheetSvg } from "./detail-sheet-view.ts";
import { renderFrontSheetSvg } from "./front-sheet-view.ts";
import { renderRiserSheetSvg } from "./riser-sheet-view.ts";
import { isSystemDiagramSheet } from "../document/system-page/diagram-sheets.ts";
import { isPhotoSheet } from "../document/photo-page/photo-sheets.ts";
import { renderPhotoSheetSvg } from "./photo-sheet-view.ts";
import { renderSystemDiagramSheetSvg } from "./system-diagram-sheet-view.ts";
import { renderSetScheduleSheetSvg } from "./set-schedule-sheet-view.ts";
import { renderCustomTableSheetSvg } from "./custom-table-sheet-view.ts";
import { isCustomTableSheet } from "../document/tables/custom.ts";
import { renderHandLayoutSheetSvg } from "./hand-gear-view.ts";

/**
 * A page Plot draws, on the desk (slice 13, page-states.md): drawn from the
 * job, or from the copy it was locked to. With Compare on, the desk draws
 * Plot's drawing now and marks what differs from the locked one: new marks in
 * red, a cloud around each changed riser group, gone ones dashed grey.
 */

const comparing = new Set<string>();

export function isComparing(sheetId: string): boolean {
  return comparing.has(sheetId);
}

export function setComparing(sheetId: string, on: boolean): void {
  if (on) comparing.add(sheetId);
  else comparing.delete(sheetId);
}

function drawnSvg(document: PlotDocument, sheet: Sheet): string {
  if (isPatchingSheet(sheet)) return renderPatchingTableSvg({ document, sheet });
  if (isDetailSheet(sheet)) return renderDetailSheetSvg({ document, sheet });
  if (isFrontSheet(sheet)) return renderFrontSheetSvg({ document, sheet });
  if (isRiserSheet(sheet)) return renderRiserSheetSvg({ document, sheet });
  if (isSystemDiagramSheet(sheet)) return renderSystemDiagramSheetSvg({ document, sheet });
  if (isPhotoSheet(sheet)) return renderPhotoSheetSvg({ document, sheet });
  if (isSetScheduleSheet(sheet)) return renderSetScheduleSheetSvg({ document, sheet });
  // His own tables (slice 17) are drawn the same way, though never locked.
  if (isCustomTableSheet(sheet)) return renderCustomTableSheetSvg({ document, sheet });
  // A layout he draws himself (slice 18): his boxes, never locked.
  if (sheet.handLayout) return renderHandLayoutSheetSvg({ document, sheet });
  return "";
}

const LEAF = /<(line|rect|path|polyline|polygon|circle|ellipse|text|image|use)\b[^>]*?(?:\/>|>[\s\S]*?<\/\1>)/g;

const num = (leaf: string, name: string): number => Number(new RegExp(`\\s${name}="(-?[\\d.]+)"`).exec(leaf)?.[1] ?? 0);

/**
 * What a mark says wherever it sits: words with no x or y, a box with no
 * corner, a line by its run. A row added near the top of the Drawing List
 * moves every row under it; they say the same, so they are not new (control
 * sweep 3, as compare.ts pairs its clouds). Null: a mark keyed only as drawn.
 */
function contentKey(leaf: string, tag: string): string | null {
  const strip = (names: readonly string[]) => names.reduce((s, name) => s.replace(new RegExp(`\\s${name}="[^"]*"`, "g"), ""), leaf);
  if (tag === "text" || tag === "rect" || tag === "image" || tag === "use") return strip(["x", "y", "transform"]);
  if (tag === "line") {
    const run = `${(num(leaf, "x2") - num(leaf, "x1")).toFixed(3)},${(num(leaf, "y2") - num(leaf, "y1")).toFixed(3)}`;
    return `${strip(["x1", "y1", "x2", "y2"])}|${run}`;
  }
  if (tag === "circle" || tag === "ellipse") return strip(["cx", "cy"]);
  return null;
}

/** Plot's drawing now, with each mark the locked drawing lacks flagged; and how many marks are gone. */
export function markNew(live: string, locked: string): { svg: string; added: number; gone: number } {
  const left = new Map<string, number>();
  const lockedLeaves = [...locked.matchAll(LEAF)];
  for (const match of lockedLeaves) left.set(match[0], (left.get(match[0]) ?? 0) + 1);
  // First the marks drawn exactly as locked, then the ones that only moved.
  const liveLeaves = [...live.matchAll(LEAF)];
  const exact = liveLeaves.map((match) => {
    const n = left.get(match[0]) ?? 0;
    if (n === 0) return false;
    left.set(match[0], n - 1);
    return true;
  });
  const moved = new Map<string, number>();
  let goneAsDrawn = 0;
  for (const match of lockedLeaves) {
    if ((left.get(match[0]) ?? 0) === 0) continue;
    left.set(match[0], left.get(match[0])! - 1);
    const key = contentKey(match[0], match[1]!);
    if (key) moved.set(key, (moved.get(key) ?? 0) + 1);
    else goneAsDrawn += 1;
  }
  let added = 0;
  let at = 0;
  const svg = live.replace(LEAF, (leaf, tag: string) => {
    const i = at;
    at += 1;
    if (exact[i]) return leaf;
    const key = contentKey(leaf, tag);
    const n = key ? moved.get(key) ?? 0 : 0;
    if (key && n > 0) {
      moved.set(key, n - 1);
      return leaf;
    }
    added += 1;
    return leaf.replace(`<${tag}`, `<${tag} data-cmp-new`);
  });
  const gone = [...moved.values()].reduce((sum, n) => sum + n, goneAsDrawn);
  return { svg, added, gone };
}

function cloudsSvg(sheet: Sheet, changes: readonly PageChange[]): string {
  if (changes.length === 0) return "";
  const box = viewportBoxInches(sheet);
  const paths = changes.map((change) => {
    const shape = { id: "cmp", layerId: LAYER_SHAPES, stroke: { weightIn: 0.02, dash: [], color: "" }, geom: { kind: "rectangle" as const, a: { xIn: change.x, yIn: change.y }, b: { xIn: change.x + change.w, yIn: change.y + change.h } }, border: "cloud" as const };
    return `<path class="cmp-cloud is-${change.kind}" d="${cloudBorderD(shape, 1)}" data-cmp-cloud="${change.kind}"><title>${change.kind === "new" ? "New since you locked it" : "Gone since you locked it"}</title></path>`;
  });
  return `<svg class="cmp-clouds" viewBox="0 0 ${box.w.toFixed(3)} ${box.h.toFixed(3)}" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true">${paths.join("")}</svg>`;
}

const f = (n: number) => n.toFixed(3);
const escText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** One mark the locked page printed that Plot no longer does, in red; words struck through. */
function goneMarkSvg(mark: PageMark): string {
  switch (mark.k) {
    case "text": {
      const b = markBounds(mark);
      const mid = mark.y - (mark.sizePt / 72) * 0.3;
      return `<text class="cmp-gone-text" x="${f(mark.x)}" y="${f(mark.y)}" font-size="${f(mark.sizePt / 72)}">${escText(mark.text)}</text><line class="cmp-strike" x1="${f(b.x0)}" y1="${f(mid)}" x2="${f(b.x1)}" y2="${f(mid)}"/>`;
    }
    case "line":
      return `<line class="cmp-gone" x1="${f(mark.x1)}" y1="${f(mark.y1)}" x2="${f(mark.x2)}" y2="${f(mark.y2)}"/>`;
    case "image":
    case "rect":
      return `<rect class="cmp-gone" x="${f(mark.x)}" y="${f(mark.y)}" width="${f(mark.w)}" height="${f(mark.h)}"/>`;
    case "poly":
      return `<polyline class="cmp-gone" points="${mark.pts.map((p) => `${f(p.xIn)},${f(p.yIn)}`).join(" ")}${mark.closed && mark.pts[0] ? ` ${f(mark.pts[0].xIn)},${f(mark.pts[0].yIn)}` : ""}"/>`;
    case "curve": {
      const first = mark.cubics[0];
      if (!first) return "";
      const d = `M${f(first.p0.xIn)} ${f(first.p0.yIn)}${mark.cubics.map((c) => ` C${f(c.c1.xIn)} ${f(c.c1.yIn)} ${f(c.c2.xIn)} ${f(c.c2.yIn)} ${f(c.p1.xIn)} ${f(c.p1.yIn)}`).join("")}`;
      return `<path class="cmp-gone" d="${d}"/>`;
    }
    case "ellipse":
      return `<ellipse class="cmp-gone" cx="${f(mark.cx)}" cy="${f(mark.cy)}" rx="${f(mark.rx)}" ry="${f(mark.ry)}"/>`;
  }
}

/** What is gone since he locked the page, drawn over Plot's drawing now. */
function goneSvg(sheet: Sheet, gone: readonly PageMark[]): string {
  if (gone.length === 0) return "";
  const box = viewportBoxInches(sheet);
  return `<svg class="cmp-gone-layer" viewBox="0 0 ${box.w.toFixed(3)} ${box.h.toFixed(3)}" width="100%" height="100%" preserveAspectRatio="none" aria-hidden="true" data-cmp-gone-layer="${gone.length}"><title>Gone since you locked it</title>${gone.map(goneMarkSvg).join("")}</svg>`;
}

/** The page's drawing inside its frame: live, locked, or (Compare on) live with the changes marked. */
export function madeSheetSvg(document: PlotDocument, sheet: Sheet): string {
  const drawn = drawSource(document, sheet);
  if (!drawn.locked || !isComparing(sheet.id)) return drawnSvg(drawn.host, drawn.sheet);
  const live = livePage(sheet);
  const marked = markNew(drawnSvg(document, live), drawnSvg(drawn.host, drawn.sheet));
  const clouds = cloudsSvg(sheet, pageChanges(document, sheet));
  const gone = goneSvg(sheet, markDiff(document, sheet).gone);
  return `<div class="cmp-view" data-compare="${sheet.id}" data-cmp-added="${marked.added}" data-cmp-gone="${marked.gone}">${marked.svg}${gone}${clouds}</div>`;
}

/** The pages already drawn ahead, for the job as it stands. */
let warm: { key: readonly unknown[]; done: Set<string> } | null = null;

/**
 * Draw the pages Plot makes ahead, one at a time, while Plot is idle. Each keeps its own drawing for the job, so the
 * first turn to it only puts it on the desk: on a slow laptop the Legend took 100 ms to draw and the Drawing List 40,
 * all inside the press on the tab (2026-12-30). `more()` says whether there is time for another. True once all are drawn.
 */
export function warmMadeSheets(document: PlotDocument, more: () => boolean): boolean {
  if (!artReady()) return true;
  const key = [artGeneration(), ...jobKey(document)];
  if (!warm || !sameJob(warm.key, key)) warm = { key, done: new Set() };
  for (const sheet of document.sections.flatMap((section) => section.sheets)) {
    if (warm.done.has(sheet.id)) continue;
    if (!more()) return false;
    madeSheetSvg(document, sheet);
    warm.done.add(sheet.id);
  }
  return true;
}
