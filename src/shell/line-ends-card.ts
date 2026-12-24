import "../styles/line-ends-card.css";
import { headBack, headInk, isGridHead, type GridHead } from "../document/drawing-geometry.ts";
import { HEAD_GRID, type HeadChoice, type LineEnds } from "../document/line-ends.ts";
import { icon } from "./icons.ts";
import { tipAttrs } from "./tooltip.ts";

/**
 * Survey's Endings picker (LineEndingsPicker.jsx): a Start and End switch, a row of five heads, and an
 * arrow that opens all ten. It sits in the armed tool's card (line-card.ts) and the selection bar's
 * (selection-bar-style.ts); each owns its writes.
 */

/** The heads Plot drew before the grid show as the one they look like. */
function asGrid(head: HeadChoice): GridHead | "vShape" | "openTriangle" | null {
  if (head === "none") return null;
  if (head === "solid") return "closedArrow";
  if (head === "openCircle") return "circle";
  return head === "vShape" || head === "openTriangle" || isGridHead(head) ? head : null;
}

const n = (value: number): string => String(Math.round(value * 100) / 100);

function headSvg(head: HeadChoice, x: number, y: number, angleRad: number, w: number): string {
  const style = asGrid(head);
  if (!style) return "";
  const ink = headInk(style, { xIn: x, yIn: y }, angleRad, w);
  if (ink.kind === "circle") return `<circle cx="${n(ink.center.xIn)}" cy="${n(ink.center.yIn)}" r="${n(ink.r)}"/>`;
  return `<path${ink.fill ? ` class="is-full"` : ""} d="M${ink.points.map((p) => `${n(p.xIn)} ${n(p.yIn)}`).join("L")}${ink.closed ? "Z" : ""}"/>`;
}

/** A short line with its two heads, as the page draws them. */
export function endsSampleSvg(ends: Partial<LineEnds>, size: { readonly width: number; readonly height: number; readonly w: number }): string {
  const { width, height, w } = size;
  const start = ends.start ?? "none";
  const end = ends.end ?? "none";
  const y = height / 2;
  // A slash crosses its end, so it needs more room at the side.
  const edge = (head: HeadChoice): number => (head === "slash" ? Math.ceil(4.1 * w) : 3);
  const back = (head: HeadChoice): number => { const style = asGrid(head); return style ? headBack(style) * w : 0; };
  const left = edge(start);
  const right = width - edge(end);
  return `<svg class="ends-sample" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" stroke-width="${w}" aria-hidden="true"><path d="M${n(left + back(start))} ${n(y)}H${n(right - back(end))}"/>${headSvg(start, left, y, Math.PI, w)}${headSvg(end, right, y, 0, w)}</svg>`;
}

/** Which end the card is on, and whether all ten show. A card opens on End with five. */
let view: { side: "start" | "end"; all: boolean } = { side: "end", all: false };

export function resetEndsView(): void {
  view = { side: "end", all: false };
}

/** `null`: the picks differ. */
export function endsBodyHtml(ends: { readonly start: HeadChoice | null; readonly end: HeadChoice | null }): string {
  const { side, all } = view;
  const now = ends[side] === null ? null : asGrid(ends[side]) ?? "none";
  const tile = (head: (typeof HEAD_GRID)[number]): string =>
    `<button type="button" class="ends-tile${head.value === now ? " is-on" : ""}" data-line-end="${head.value}" aria-pressed="${head.value === now}" ${tipAttrs(head.label, null)}>${endsSampleSvg({ [side]: head.value }, { width: 24, height: 20, w: 1.4 })}</button>`;
  const fixed = HEAD_GRID.slice(0, 4);
  // The fifth is the end it has now, when the first four do not hold it.
  const fifth = HEAD_GRID.slice(4).find((head) => head.value === now) ?? HEAD_GRID[4]!;
  const more = all ? "Fewer endings" : "All endings";
  const which = (value: "start" | "end", word: string): string => `<button type="button" class="ends-side${side === value ? " is-on" : ""}" data-line-end-side="${value}" aria-pressed="${side === value}">${word}</button>`;
  return `<div class="line-ends" data-line-part="ends">
    <div class="ends-head"><span>Endings</span><div class="ends-sides" role="group" aria-label="Which end">${which("start", "Start")}${which("end", "End")}</div></div>
    <div class="ends-row" role="group" aria-label="${side === "start" ? "Start ending" : "End ending"}">${[...fixed, fifth].map(tile).join("")}<button type="button" class="ends-tile ends-more${all ? " is-open" : ""}" data-line-ends-more aria-expanded="${all}" ${tipAttrs(more, null)}>${icon("caret", 10)}</button></div>
    ${all ? `<div class="ends-row is-all" role="group" aria-label="All endings">${HEAD_GRID.map(tile).join("")}</div>` : ""}
  </div>`;
}

/** A press in the card: a new head to write, "view" when only the card changed, or null for something else. */
export function endsPress(button: HTMLElement): Partial<LineEnds> | "view" | null {
  const { lineEnd, lineEndSide } = button.dataset;
  if (lineEndSide === "start" || lineEndSide === "end") {
    view = { ...view, side: lineEndSide };
    return "view";
  }
  if (button.dataset.lineEndsMore !== undefined) {
    view = { ...view, all: !view.all };
    return "view";
  }
  return lineEnd ? { [view.side]: lineEnd as HeadChoice } : null;
}
