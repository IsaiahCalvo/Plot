import type { Point } from "../document/geom.ts";
import { hatchBoundaryAt, hatchEdges, type HatchEdges } from "../document/hatch-fill.ts";
import { viewportBoxInches, type Sheet } from "../document/sheet.ts";
import { paintForTool } from "../document/tool-settings.ts";
import { armTool, selectItems } from "../shell/contracts.ts";
import { chromeState } from "../shell/chrome-state.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { toolSettings } from "./tool-settings-client.ts";
import { editHost } from "./edit-spec.ts";
import { PX_PER_IN } from "./camera.ts";
import type { DeskTool } from "./draw-ui.ts";

/**
 * The Hatch tool (H): AutoCAD's "pick internal point". Hovering shows the area
 * a click fills, its islands left out; a click lays the tool's Fill there
 * (hatch-fill.ts). Esc or another tool leaves it, as every draw tool.
 */

type Ctx = {
  viewport: HTMLElement;
  overlay: SVGSVGElement | null;
  sheet: Sheet;
  tool: DeskTool;
  pointFrom: (event: { clientX: number; clientY: number }) => Point;
};

let ctx: Ctx | null = null;
let frame = 0;
/** The edges are traced once per Sheet version: every Sheet change makes a new object. */
const edgeCache = new WeakMap<Sheet, HatchEdges>();

function edgesFor(sheet: Sheet): HatchEdges {
  let edges = edgeCache.get(sheet);
  if (!edges) {
    edges = hatchEdges(sheet);
    edgeCache.set(sheet, edges);
  }
  return edges;
}

function ringD(ring: readonly Point[]): string {
  return `${ring.map((p, i) => `${i === 0 ? "M" : "L"}${(p.xIn * PX_PER_IN).toFixed(2)} ${(p.yIn * PX_PER_IN).toFixed(2)}`).join(" ")} Z`;
}

function paint(svg: string): void {
  const c = ctx;
  if (!c?.overlay) return;
  const view = viewportBoxInches(c.sheet);
  c.overlay.setAttribute("viewBox", `0 0 ${view.w * PX_PER_IN} ${view.h * PX_PER_IN}`);
  c.overlay.innerHTML = svg;
}

/** The area under the pointer, outlined and tinted, or nothing when the pointer is not inside a closed area. */
export function hatchGhostSvg(sheet: Sheet, point: Point, edges: HatchEdges = edgesFor(sheet)): string {
  const found = hatchBoundaryAt(sheet, point, edges);
  if (!found) return "";
  const d = [found.outer, ...found.islands.map((island) => island.outline)].map(ringD).join(" ");
  return `<g class="hatch-ghost" data-hatch-ghost><path d="${d}" /></g>`;
}

function inView(c: Ctx, point: Point): boolean {
  const view = viewportBoxInches(c.sheet);
  return point.xIn >= 0 && point.yIn >= 0 && point.xIn <= view.w && point.yIn <= view.h;
}

function onDown(event: PointerEvent): void {
  const c = ctx;
  if (!c || c.tool !== "hatch" || event.button !== 0) return;
  const point = c.pointFrom(event);
  if (!inView(c, point)) return;
  event.preventDefault();
  event.stopPropagation();
  paint("");
  const id = crypto.randomUUID();
  const fill = paintForTool(toolSettings(), "hatch").fill;
  const draw = { type: "drawHatch", sheetId: c.sheet.id, at: point, id, ...(fill ? { fillStyle: fill } : {}) } as const;
  const host = editHost.peek();
  if (chromeState().drawRepeat === "once" && host) {
    // Filled, picked and back on Select in one paint, as a placed Dimension (three paints before).
    // A click where no area closes is refused and keeps Hatch armed.
    host.run(draw, "Hatched the area", undefined, { pick: [{ kind: "shape", id }], tool: "select" });
    return;
  }
  panelAction.peek()?.(draw, "Hatched the area");
  if (chromeState().drawRepeat === "once" && ctx?.sheet.shapes.some((shape) => shape.id === id)) {
    armTool.peek()?.("select");
    selectItems.peek()?.([{ kind: "shape", id }]);
  }
}

function onMove(event: PointerEvent): void {
  const c = ctx;
  if (!c || c.tool !== "hatch") return;
  const point = c.pointFrom(event);
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    if (ctx?.tool === "hatch") paint(inView(ctx, point) ? hatchGhostSvg(ctx.sheet, point) : "");
  });
}

function onLeave(): void {
  cancelAnimationFrame(frame);
  if (ctx?.tool === "hatch") paint("");
}

/** With Hatch armed, the Sheet's edges and graph are traced while the pointer is still, so the first hover answers at once. */
function warm(sheet: Sheet): void {
  const idle = (globalThis as { requestIdleCallback?: (run: () => void) => number }).requestIdleCallback ?? ((run: () => void) => setTimeout(run, 50));
  idle(() => {
    if (ctx?.tool === "hatch" && ctx.sheet === sheet) hatchBoundaryAt(sheet, { xIn: -1, yIn: -1 }, edgesFor(sheet));
  });
}

/** Binds the Hatch tool on every paint of the desk; returns the unbind. */
export function bindHatchGestures(next: Ctx): () => void {
  ctx = next;
  if (next.tool === "hatch") warm(next.sheet);
  next.viewport.addEventListener("pointerdown", onDown, true);
  next.viewport.addEventListener("pointermove", onMove);
  next.viewport.addEventListener("pointerleave", onLeave);
  return () => {
    next.viewport.removeEventListener("pointerdown", onDown, true);
    next.viewport.removeEventListener("pointermove", onMove);
    next.viewport.removeEventListener("pointerleave", onLeave);
  };
}
