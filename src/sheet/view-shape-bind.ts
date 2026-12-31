import type { Sheet } from "../document/sheet.ts";
import { cornerOf, notchShape } from "../document/view-shape.ts";
import { findViewport, type PlanPoint, type PlotViewport } from "../document/viewports.ts";
import { PX_PER_IN } from "./camera.ts";
import { enlargedPlanApply } from "./enlarged-plan-bind.ts";
import { paperInchesFromClient } from "./notes.ts";
import { pressesButton } from "../shell/own-keys.ts";

/**
 * A view's shape on the desk (docs/ui/viewports/DESIGN.md, "Polygon clip"):
 * the card's Shape pick (rectangle, draw a shape, notch a corner), drawing
 * the shape point by point, and dragging, adding and removing its points.
 * Each change is one `shape` step, so undo puts the old outline back.
 */

const GRID_IN = 0.125;
const snap = (v: number) => Math.round(v / GRID_IN) * GRID_IN;

function apply(id: string, points: readonly PlanPoint[] | null, done: string): void {
  enlargedPlanApply.peek()?.({ op: "shape", id, points }, done);
}

function outlinePoints(vp: PlotViewport): PlanPoint[] {
  return vp.clip.kind === "polygon" ? [...vp.clip.points] : [];
}

/** Moves the drawn outline and the cut to new points while a handle drags, before the step is saved. */
function previewShape(frame: HTMLElement, vp: PlotViewport, points: readonly PlanPoint[]): void {
  const f = vp.frame;
  const polygon = frame.querySelector<SVGPolygonElement>(".enlarged-plan-outline polygon");
  polygon?.setAttribute("points", points.map((p) => `${(p.xIn - f.xIn) * PX_PER_IN},${(p.yIn - f.yIn) * PX_PER_IN}`).join(" "));
  frame.style.setProperty("--view-clip", `polygon(${points.map((p) => `${((p.xIn - f.xIn) / f.widthIn) * 100}% ${((p.yIn - f.yIn) / f.heightIn) * 100}%`).join(", ")})`);
}

/** The point handles and the add-a-point handles of a picked, shaped view. */
export function bindShapeHandles(frame: HTMLElement, paper: HTMLElement, sheet: Sheet, vp: PlotViewport): void {
  const points = outlinePoints(vp);
  if (points.length === 0) return;
  for (const handle of frame.querySelectorAll<HTMLElement>("[data-view-point]")) {
    const index = Number(handle.dataset.viewPoint);
    let moving: PlanPoint[] | null = null;
    handle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      handle.setPointerCapture(event.pointerId);
      moving = [...points];
    });
    handle.addEventListener("pointermove", (event) => {
      if (!moving) return;
      const at = paperInchesFromClient(paper, sheet, event.clientX, event.clientY);
      moving[index] = event.altKey ? at : { xIn: snap(at.xIn), yIn: snap(at.yIn) };
      handle.style.left = `${(moving[index]!.xIn - vp.frame.xIn) * PX_PER_IN}px`;
      handle.style.top = `${(moving[index]!.yIn - vp.frame.yIn) * PX_PER_IN}px`;
      previewShape(frame, vp, moving);
    });
    const finish = (event: PointerEvent) => {
      const next = moving;
      moving = null;
      if (!next) return;
      event.stopPropagation();
      if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
      if (next[index]!.xIn === points[index]!.xIn && next[index]!.yIn === points[index]!.yIn) return;
      apply(vp.id, next, "Moved a point of the view's shape");
    };
    handle.addEventListener("pointerup", finish);
    handle.addEventListener("pointercancel", finish);
    handle.addEventListener("dblclick", (event) => {
      event.preventDefault();
      event.stopPropagation();
      apply(vp.id, points.filter((_, i) => i !== index), "Removed a point from the view's shape");
    });
  }
  for (const handle of frame.querySelectorAll<HTMLElement>("[data-view-insert]")) {
    const index = Number(handle.dataset.viewInsert);
    handle.addEventListener("pointerdown", (event) => event.stopPropagation());
    handle.addEventListener("dblclick", (event) => event.stopPropagation());
    handle.addEventListener("click", (event) => {
      event.stopPropagation();
      const a = points[index]!;
      const b = points[(index + 1) % points.length]!;
      const mid = { xIn: (a.xIn + b.xIn) / 2, yIn: (a.yIn + b.yIn) / 2 };
      // A point on a straight edge is dropped as adding nothing; nudge it out a little so he sees it and can drag it.
      const len = Math.hypot(b.xIn - a.xIn, b.yIn - a.yIn) || 1;
      const out = { xIn: mid.xIn + ((b.yIn - a.yIn) / len) * 0.125, yIn: mid.yIn - ((b.xIn - a.xIn) / len) * 0.125 };
      apply(vp.id, [...points.slice(0, index + 1), out, ...points.slice(index + 1)], "Added a point to the view's shape");
    });
  }
}

/** The card's Shape pick. */
export function bindShapePick(card: HTMLElement, sheet: Sheet, id: string): void {
  const pick = card.querySelector<HTMLSelectElement>("[data-view-shape]");
  pick?.addEventListener("change", () => {
    const vp = findViewport(sheet, id);
    const value = pick.value;
    if (!vp) return;
    if (value === "rect") apply(id, null, "Made the view a rectangle");
    else if (value === "draw") startShapeDraw(sheet, id);
    else {
      const corner = cornerOf(value.replace(/^notch-/, ""));
      if (corner) apply(id, notchShape(vp.frame, corner), "Notched a corner of the view");
    }
  });
}

let drawing: { layer: HTMLElement; stop: () => void } | null = null;

export function stopShapeDraw(): void {
  drawing?.stop();
}

/**
 * Draw the view's shape point by point on the paper: each click adds a
 * point (on the 1/8 in grid; Alt places it freely). Click the first point,
 * double-click or press Enter to close it; Backspace takes the last point
 * back; Esc stops without a change. The overlay lives on the page, so a desk
 * repaint does not drop the points.
 */
export function startShapeDraw(sheet: Pick<Sheet, "id" | "template">, id: string): void {
  stopShapeDraw();
  const desk = document.querySelector<HTMLElement>("[data-desk]");
  const paper = desk?.querySelector<HTMLElement>("[data-paper]");
  if (!desk || !paper || desk.dataset.sheetId !== sheet.id) return;
  const size = sheet.template.paper;
  const rect = desk.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.className = "view-shape-draw";
  layer.dataset.viewShapeDraw = id;
  layer.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`;
  layer.innerHTML = `<p class="enlarged-plan-hint">Click to add each point. Click the first point or press Enter to finish. Esc stops.</p><svg aria-hidden="true"><polyline points=""/><g></g></svg>`;
  document.body.append(layer);
  const points: PlanPoint[] = [];
  let hover: PlanPoint | null = null;
  const toClient = (p: PlanPoint) => {
    const r = paper.getBoundingClientRect();
    const l = layer.getBoundingClientRect();
    return { x: r.left - l.left + (p.xIn / size.widthIn) * r.width, y: r.top - l.top + (p.yIn / size.heightIn) * r.height };
  };
  const draw = () => {
    const all = hover ? [...points, hover] : points;
    layer.querySelector("polyline")!.setAttribute("points", all.map(toClient).map((c) => `${c.x},${c.y}`).join(" "));
    layer.querySelector("g")!.innerHTML = points.map(toClient).map((c, i) => `<circle cx="${c.x}" cy="${c.y}" r="${i === 0 ? 5 : 3.5}"/>`).join("");
  };
  const at = (event: PointerEvent | MouseEvent): PlanPoint => {
    const p = paperInchesFromClient(paper, sheet as Sheet, event.clientX, event.clientY);
    return event.altKey ? p : { xIn: snap(p.xIn), yIn: snap(p.yIn) };
  };
  const stop = () => {
    window.removeEventListener("keydown", onKey, true);
    layer.remove();
    drawing = null;
  };
  const finish = () => {
    const done = [...points];
    stop();
    if (done.length < 3) return;
    apply(id, done, "Drew the view's shape");
  };
  const onKey = (event: KeyboardEvent) => {
    if (pressesButton(event)) return;
    if (event.key === "Escape") stop();
    else if (event.key === "Enter") finish();
    else if (event.key === "Backspace") points.pop();
    else return;
    event.preventDefault();
    event.stopPropagation();
    draw();
  };
  window.addEventListener("keydown", onKey, true);
  layer.addEventListener("pointermove", (event) => {
    hover = at(event);
    draw();
  });
  layer.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const p = at(event);
    const first = points[0];
    if (first && points.length >= 3) {
      const a = toClient(first);
      const l = layer.getBoundingClientRect();
      if (Math.hypot(event.clientX - l.left - a.x, event.clientY - l.top - a.y) <= 10) return finish();
    }
    points.push(p);
    draw();
  });
  layer.addEventListener("dblclick", (event) => {
    event.preventDefault();
    // The double-click's second press added a point on top of the last one; cleanShape drops it.
    finish();
  });
  drawing = { layer, stop };
}
