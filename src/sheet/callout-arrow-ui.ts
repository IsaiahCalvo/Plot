import type { Point } from "../document/geom.ts";
import { isLayerLocked } from "../document/layers.ts";
import { calloutLeaderRuns, type CalloutGeom } from "../document/shapes.ts";
import { snapPoint, type SnapHit } from "../document/snap.ts";
import { crossSvg, px, snapGlyphSvg } from "./canvas-feedback.ts";
import { PX_PER_IN } from "./camera.ts";
import { isSnapping } from "./draw-ui.ts";
import { editDesk, say, send } from "./edit-command.ts";
import { editOverlay } from "./edit-preview.ts";

/**
 * Add arrow (AutoCAD's MLEADEREDIT Add leader): after the menu row, the new arrow follows the pointer
 * from the box, snapping as a drawn point does, and a click puts its tip there in one undo step.
 * Esc, a right-click or a click off the desk puts nothing down.
 */

let stop: (() => void) | null = null;

/** The box end a tip at `tip` draws from: the same rule as the Callout's own arrows. */
function anchorFor(geom: CalloutGeom, tip: Point): Point {
  const run = calloutLeaderRuns({ ...geom, more: [{ tip }] })[1]!;
  return run[run.length - 1]!;
}

const n = (value: number): string => String(Math.round(value * 1000) / 1000);

export function startAddArrow(shapeId: string): void {
  stop?.();
  const start = editDesk();
  const first = start?.sheet.shapes.find((shape) => shape.id === shapeId);
  if (!start || !first || first.geom.kind !== "callout") return;
  if (isLayerLocked(start.sheet.layerStates, first.layerId)) {
    say("That Callout's Layer is locked. Unlock it to add an arrow.", "error");
    return;
  }
  const deskEl = start.desk;
  deskEl.dataset.addArrow = "";
  // Not worded as a tool's prompt ("Click ...", "Tool · ..."): those are left to a command bar and never toast.
  say("New arrow: click where it points, or press Esc.");

  const callout = (): CalloutGeom | null => {
    const shape = editDesk()?.sheet.shapes.find((one) => one.id === shapeId);
    return shape?.geom.kind === "callout" ? shape.geom : null;
  };
  const target = (event: PointerEvent): { point: Point; snap: SnapHit | null } | null => {
    const d = editDesk();
    const geom = callout();
    if (!d || !geom) return null;
    const raw = d.pointFromEvent(event);
    const others = { ...d.sheet, shapes: d.sheet.shapes.filter((shape) => shape.id !== shapeId) };
    const snap = isSnapping() ? snapPoint({ cursor: raw, sheet: others, devices: d.document.devices, zoom: d.zoom(), from: anchorFor(geom, raw) }) : null;
    return { point: snap?.point ?? raw, snap };
  };
  const paint = (event: PointerEvent): void => {
    const d = editDesk();
    const geom = callout();
    const at = target(event);
    const overlay = d ? editOverlay(d.desk, d.sheet) : null;
    if (!d || !geom || !at || !overlay) return;
    const zoom = d.zoom();
    const from = anchorFor(geom, at.point);
    const line = `<path class="edit-band" stroke-width="${n(px(1, zoom))}" d="M${n(from.xIn * PX_PER_IN)} ${n(from.yIn * PX_PER_IN)}L${n(at.point.xIn * PX_PER_IN)} ${n(at.point.yIn * PX_PER_IN)}" />`;
    overlay.innerHTML = line + crossSvg(at.point, zoom, 15) + (at.snap ? snapGlyphSvg(at.snap, zoom) : "");
  };
  const end = (): void => {
    window.removeEventListener("pointermove", paint, true);
    window.removeEventListener("pointerdown", down, true);
    window.removeEventListener("keydown", key, true);
    delete deskEl.dataset.addArrow;
    const d = editDesk();
    const overlay = d ? editOverlay(d.desk, d.sheet) : null;
    if (overlay) overlay.innerHTML = "";
    stop = null;
  };
  // The press that places the tip is the select tool's press too: taken here first, so it neither picks nor moves.
  const swallow = (event: Event): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const down = (event: PointerEvent): void => {
    const d = editDesk();
    const onDesk = d && event.target instanceof Node && d.viewport.contains(event.target);
    if (event.button !== 0 || !onDesk) {
      end();
      if (onDesk) say("No arrow added");
      return;
    }
    swallow(event);
    window.addEventListener("pointerup", swallow, { capture: true, once: true });
    window.addEventListener("click", swallow, { capture: true, once: true });
    const at = target(event);
    end();
    if (!d || !at) return;
    send({ type: "editShapeVertex", sheetId: d.sheet.id, shapeId, op: { op: "addArrow", point: at.point } }, "Arrow added", false);
  };
  const key = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    swallow(event);
    end();
    say("No arrow added");
  };
  window.addEventListener("pointermove", paint, true);
  window.addEventListener("pointerdown", down, true);
  window.addEventListener("keydown", key, true);
  stop = end;
}
