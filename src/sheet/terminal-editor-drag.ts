import { canEditWiring, editorState, editorTarget, rootEl, sendWiring } from "./terminal-editor.ts";
import { moveTerminal, splitWire } from "./terminal-editor-events.ts";
import { addRowDragKind, cancelRowDrag } from "../shell/legend-row-drag.ts";
import { screenMatrix } from "./screen-matrix.ts";

/**
 * Drags in the terminal editor, React Flow's handle model on the generator's
 * picture: a terminal dragged along the box goes with the pointer, the place it
 * will take lights up, and the drop moves it (and its row), a wire
 * end dragged onto a terminal lands that conductor there, and a row's grip
 * dragged up or down the table moves the terminal. Each drop is one edit.
 * Pointer events, so a finger works the same on a phone.
 *
 * A wire end connects the way draw.io's connectors do (mxConstraintHandler):
 * while it is dragged every terminal shows as a place to land, the nearest
 * one within the pointer's tolerance (4 px, 12 on touch: mxGraph.tolerance
 * and Graph.touchStyle) lights up and the end snaps onto it, and Esc calls
 * the drag off (mxEdgeHandler's escape). A wire cannot be left loose here
 * (typical-details.md), so an end dropped on no terminal slides back to
 * where it came from instead of vanishing.
 *
 * A row's grip moves on the Legend rows' drag (legend-row-drag.ts): the row
 * lifts, the rows it passes slide apart, and it glides into its gap.
 */

type Drag =
  | { kind: "terminal"; name: string; from: number; svg: SVGSVGElement; held: SVGRectElement; grabbed: number; to: number }
  | { kind: "wire"; id: string; svg: SVGSVGElement; line: SVGLineElement; over: string | null; home: { x: number; y: number } };

let drag: Drag | null = null;
const NS = "http://www.w3.org/2000/svg";

function svgPoint(svg: SVGSVGElement, event: PointerEvent): { x: number; y: number } {
  const m = screenMatrix(svg);
  if (!m) return { x: 0, y: 0 };
  const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(m.inverse());
  return { x: p.x, y: p.y };
}

/** Terminal hit boxes, left to right, with their center x. */
function pins(svg: SVGSVGElement): { name: string; x: number; el: SVGRectElement }[] {
  return [...svg.querySelectorAll<SVGRectElement>("[data-te-term]")].map((el) => ({ name: el.dataset.teTerm ?? "", x: el.x.baseVal.value + el.width.baseVal.value / 2, el }));
}

function dragLine(svg: SVGSVGElement): SVGLineElement {
  const el = document.createElementNS(NS, "line");
  el.setAttribute("class", "te-drag-wire");
  svg.querySelector(".te-hits")?.append(el);
  return el;
}

/** The terminal in hand: its own box, over the picture. */
function heldBox(svg: SVGSVGElement, term: SVGRectElement): SVGRectElement {
  const el = document.createElementNS(NS, "rect");
  el.setAttribute("class", "te-held");
  for (const side of ["x", "y", "width", "height"]) el.setAttribute(side, term.getAttribute(side) ?? "0");
  svg.querySelector(".te-hits")?.append(el);
  return el;
}

function light(list: readonly { el: SVGRectElement }[], at: number): void {
  list.forEach((pin, i) => pin.el.classList.toggle("is-over", i === at));
}

function onDown(event: PointerEvent): void {
  const root = rootEl();
  const target = event.target instanceof Element ? event.target : null;
  if (!root || !target || !root.contains(target) || event.button !== 0 || !canEditWiring() || !editorTarget()) return;
  const svg = target.closest<SVGSVGElement>("svg[data-te-svg]");
  const term = target.closest<SVGRectElement>("[data-te-term]");
  const end = target.closest<SVGRectElement>("[data-te-wire]");
  if (svg && end) {
    const x = end.x.baseVal.value + end.width.baseVal.value / 2;
    const y = end.y.baseVal.value;
    const l = dragLine(svg);
    for (const [k, v] of Object.entries({ x1: x, y1: y, x2: x, y2: y })) l.setAttribute(k, String(v));
    svg.classList.add("is-landing");
    drag = { kind: "wire", id: end.dataset.teWire ?? "", svg, line: l, over: null, home: { x, y } };
    tolerancePx = event.pointerType === "touch" ? TOUCH_TOLERANCE_PX : MOUSE_TOLERANCE_PX;
  } else if (svg && term) {
    const from = Number(term.dataset.teIndex);
    drag = { kind: "terminal", name: term.dataset.teTerm ?? "", from, svg, held: heldBox(svg, term), grabbed: svgPoint(svg, event).x - term.x.baseVal.value, to: from };
    light(pins(svg), from);
  } else return;
  event.preventDefault();
  (target as Element).setPointerCapture?.(event.pointerId);
}

function onMove(event: PointerEvent): void {
  if (!drag) return;
  event.preventDefault();
  const p = svgPoint(drag.svg, event);
  const list = pins(drag.svg);
  if (drag.kind === "terminal") {
    // Held inside the box, from the first terminal's place to the last's.
    const start = (i: number): number => list.at(i)?.el.x.baseVal.value ?? 0;
    const x = Math.min(Math.max(p.x - drag.grabbed, start(0)), start(-1));
    drag.held.setAttribute("x", String(x));
    let best = 0;
    list.forEach((pin, i) => {
      if (Math.abs(start(i) - x) < Math.abs(start(best) - x)) best = i;
    });
    drag.to = best;
    light(list, best);
    return;
  }
  const near = nearestPin(list, event.clientX, event.clientY);
  drag.over = near?.name ?? null;
  // On a terminal the end sits on it, where the wire will land; off one it follows the pointer.
  const to = near ? { x: near.x, y: near.el.y.baseVal.value + LAND_DY } : p;
  drag.line.setAttribute("x2", String(to.x));
  drag.line.setAttribute("y2", String(to.y));
  for (const pin of list) pin.el.classList.toggle("is-over", pin.name === drag.over);
}

const MOUSE_TOLERANCE_PX = 4;
const TOUCH_TOLERANCE_PX = 12;
let tolerancePx = MOUSE_TOLERANCE_PX;
/** A landed wire meets its terminal 1 pt under the top of the terminal's hit (terminal-preview.ts). */
const LAND_DY = 1 / 72;

/** The terminal whose hit, grown by the tolerance, holds the pointer; the nearest center when two do. */
function nearestPin(list: ReturnType<typeof pins>, x: number, y: number): ReturnType<typeof pins>[number] | null {
  let best: ReturnType<typeof pins>[number] | null = null;
  let bestD = Infinity;
  for (const pin of list) {
    const r = pin.el.getBoundingClientRect();
    if (x < r.left - tolerancePx || x > r.right + tolerancePx || y < r.top - tolerancePx || y > r.bottom + tolerancePx) continue;
    const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
    if (d < bestD) { best = pin; bestD = d; }
  }
  return best;
}

/** The dragged end slides back to where it came from, then goes (120 ms, ease out). */
function slideBack(l: SVGLineElement, home: { x: number; y: number }): void {
  const x0 = Number(l.getAttribute("x2")), y0 = Number(l.getAttribute("y2"));
  const t0 = performance.now();
  const step = (now: number): void => {
    const t = Math.min(1, (now - t0) / 120);
    const e = 1 - (1 - t) ** 3;
    l.setAttribute("x2", String(x0 + (home.x - x0) * e));
    l.setAttribute("y2", String(y0 + (home.y - y0) * e));
    if (t < 1) requestAnimationFrame(step);
    else l.remove();
  };
  requestAnimationFrame(step);
}

/** Call the drag under way off, leaving the job as it was; the editor's Esc asks this first. */
export function cancelTerminalDrag(): boolean {
  const done = drag;
  drag = null;
  if (!done) return cancelRowDrag();
  done.svg.querySelectorAll(".is-over").forEach((el) => el.classList.remove("is-over"));
  if (done.kind === "terminal") done.held.remove();
  else {
    done.svg.classList.remove("is-landing");
    slideBack(done.line, done.home);
  }
  return true;
}

function onUp(): void {
  const done = drag;
  drag = null;
  const target = editorTarget();
  if (!done || !target) return;
  done.svg.querySelectorAll(".is-over").forEach((el) => el.classList.remove("is-over"));
  if (done.kind === "terminal") {
    done.held.remove();
    if (done.to !== done.from) moveTerminal(done.name, done.to, "name", true);
    return;
  }
  done.svg.classList.remove("is-landing");
  if (!done.over) {
    slideBack(done.line, done.home);
    return;
  }
  done.line.remove();
  const [cable, index] = splitWire(done.id);
  const state = editorState();
  if (state) state.focus = { key: `land:${cable}#${index}`, byHand: true };
  sendWiring({ op: "land", cable, conductor: index, to: { part: target.part.id, terminal: done.over } }, "Conductor landed", true);
}

export function bindTerminalDrags(): void {
  document.addEventListener("pointerdown", onDown);
  document.addEventListener("pointermove", onMove);
  document.addEventListener("pointerup", onUp);
  document.addEventListener("pointercancel", () => {
    cancelTerminalDrag();
  });
  addRowDragKind({
    grip: "[data-te-grip]",
    row: "tr[data-te-index]",
    key: (row) => row.dataset.teRow ?? "",
    move: (rows, from, to) => moveTerminal(rows[from]?.dataset.teRow ?? "", to, "grip", true),
    canEdit: () => canEditWiring() && Boolean(editorTarget()),
  });
}
