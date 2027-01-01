import { writeSheetCss } from "./write-sheet-css.ts";
/**
 * A closet box or a backbone on a riser picks as a Visio shape does: one
 * click outlines it ("Select, move, resize, and rotate shapes": a click on a
 * shape selects it), Esc or a click elsewhere lets go. Neither stands for
 * Devices, so the job's selection stays empty; the pick lives here and is
 * drawn by one stylesheet, so a repaint keeps it.
 *
 * Its keys follow Visio's ("Keyboard shortcuts for Visio"):
 * - Enter or F2 runs the shape's double-click: a closet opens its card, a
 *   backbone the Closets pane.
 * - Left and Right move a closet one place along its floor, the keyboard's
 *   form of dragging it sideways (riser-trace.ts closet drag). One undo step.
 * - Delete says where to remove it: Plot draws both from the Closets pane.
 */

export type ShapePick = { readonly kind: "closet" | "backbone"; readonly id: string };

let pick: ShapePick | null = null;
let sheet: CSSStyleSheet | null = null;

function paint(): void {
  if (typeof CSSStyleSheet === "undefined") return;
  if (!sheet) {
    try {
      sheet = new CSSStyleSheet();
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    } catch {
      return;
    }
  }
  if (!pick) {
    writeSheetCss(sheet, "");
    return;
  }
  const id = CSS.escape(pick.id);
  // A backbone: its lines, as a picked group's are drawn. A closet's outline is its own mark (pickMarkSvg).
  writeSheetCss(sheet, pick.kind === "backbone"
    ? `.riser-sheet :is(line, path).rs-line[data-riser-backbone="${id}"] { stroke: var(--accent) !important; stroke-width: calc(2 * var(--screen-px, 1px)) !important; vector-effect: non-scaling-stroke; }`
    : "");
}

/**
 * A picked closet's outline, on top of everything on the page: its box is
 * filled with paper and would hide an outline drawn under it. Drawn with the
 * page (riser-sheet-view.ts), so a repaint keeps it, and put in place at once
 * when the pick changes.
 */
export function pickMarkSvg(closetBox: { x: number; y: number; w: number; h: number } | null): string {
  if (!closetBox || pick?.kind !== "closet") return "";
  const r = (v: number): string => String(Math.round(v * 1000) / 1000);
  // It rides with its box while the box is dragged or settles (riser-trace.ts closetItems).
  return `<rect class="rs-pick" data-riser-pick="${pick.id.replaceAll('"', "&quot;")}" x="${r(closetBox.x)}" y="${r(closetBox.y)}" width="${r(closetBox.w)}" height="${r(closetBox.h)}"/>`;
}

function placeMark(): void {
  const svg = document.querySelector<SVGSVGElement>("[data-desk] svg.riser-sheet");
  if (!svg) return;
  svg.querySelectorAll(".rs-pick").forEach((el) => el.remove());
  if (pick?.kind !== "closet") return;
  const hit = svg.querySelector<SVGRectElement>(`rect.rs-hit[data-open-closet="${CSS.escape(pick.id)}"]`);
  if (!hit) return;
  const holder = document.createElementNS("http://www.w3.org/2000/svg", "g");
  holder.innerHTML = pickMarkSvg({ x: hit.x.baseVal.value, y: hit.y.baseVal.value, w: hit.width.baseVal.value, h: hit.height.baseVal.value });
  svg.append(...holder.childNodes);
}

export function riserShapePick(): ShapePick | null {
  return pick;
}

export function setRiserShapePick(next: ShapePick | null): void {
  if (pick?.kind === next?.kind && pick?.id === next?.id) return;
  pick = next;
  paint();
  placeMark();
}

/** The drawn node a pick stands on, on the riser now on the desk. */
export function shapePickNode(svg: SVGSVGElement, at: ShapePick): SVGGraphicsElement | null {
  const id = CSS.escape(at.id);
  return svg.querySelector<SVGGraphicsElement>(at.kind === "closet" ? `rect.rs-hit[data-open-closet="${id}"]` : `.rs-hit-line[data-riser-backbone="${id}"], [data-riser-backbone="${id}"]`);
}
