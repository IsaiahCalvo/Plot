import { constrainSegmentTo15, type Point } from "../document/geom.ts";
import { isLayerHidden, isLayerLocked, isDeviceHidden } from "../document/layers.ts";
import type { PlotDocument } from "../document/model.ts";
import type { PathwayPatch } from "../document/pathway-actions.ts";
import { nearestOnPolyline, type Pathway } from "../document/pathways.ts";
import { HOME_RUN_IN } from "../document/pathway-scene.ts";
import { clickWithKeys, selectionItems, type PickItem } from "../document/select.ts";
import type { Sheet } from "../document/sheet.ts";
import { pickToleranceIn, topShapeUnderPointer } from "./hit.ts";
import type { DeskTool } from "./draw-ui.ts";
import { setRouteDrag } from "./cable-length-live.ts";
import { DRAG_START_PX } from "./handle-kit.ts";

/**
 * Picking and reshaping a Pathway on the desk. With Select armed, a press on
 * a route picks it (Shift adds or drops it), unless a Device, a grip or a
 * Shape is under the pointer: those keep their own press. A press on a grip of
 * the picked route drags that point; Shift holds the leg to 15°, and a point
 * let go on a Device lands on its middle and serves it. A press on the body
 * drags the whole route, as a Line or a Polyline moves. Each frame writes;
 * the release is one undo step (main.ts `dragWrite`). The point stays put for
 * the first 4 px, so a click on a grip writes nothing, and Esc puts it back
 * (interaction-rules section 7).
 */

type Live = {
  readonly pathway: Pathway;
  readonly index: number;
  readonly grab: Point;
  readonly from: Point;
  readonly downX: number;
  readonly downY: number;
  moved: boolean;
  last: string;
};

/** The topmost visible, unlocked route within pick reach of the point. */
export function pathwayUnderPointer(sheet: Sheet, point: Point, zoom: number): Pathway | null {
  const reach = pickToleranceIn(zoom, HOME_RUN_IN);
  const routes = sheet.pathways ?? [];
  for (let i = routes.length - 1; i >= 0; i -= 1) {
    const pathway = routes[i]!;
    if (isLayerHidden(sheet.layerStates, pathway.layerId) || isLayerLocked(sheet.layerStates, pathway.layerId)) continue;
    if (nearestOnPolyline(pathway.points, point).distance <= reach) return pathway;
  }
  return null;
}

/** The middle of a Device glyph on this Sheet under the point, with its id. */
function deviceAt(document: PlotDocument, sheet: Sheet, point: Point): { id: string; at: Point } | null {
  for (let i = document.devices.length - 1; i >= 0; i -= 1) {
    const device = document.devices[i]!;
    const at = device.placement;
    if (at.kind !== "placed" || at.sheetId !== sheet.id || isDeviceHidden(sheet.layerStates, device)) continue;
    if (Math.abs(point.xIn - at.xIn) <= at.widthIn / 2 && Math.abs(point.yIn - at.yIn) <= at.heightIn / 2) return { id: device.id, at: { xIn: at.xIn, yIn: at.yIn } };
  }
  return null;
}

/**
 * Who a press on a route belongs to. While a Block or Marker waits to drop or
 * a scale is being set, the press is theirs ("pass"). In Sheet mode the plan
 * is one framed object, so its routes are picked only in Viewport mode, as its
 * Devices are; the grips of a route already picked still drag ("grips").
 * Bughunt 1: a Loop of Speakers along the corridor picked the home run under
 * the second click and ended placing; in Sheet mode a click picked the route.
 */
export function routePress(state: {
  pendingBlockId?: string | null;
  pendingMarkerNoteId?: string | null;
  calibrating?: boolean;
  focus: string;
}): "pass" | "grips" | "all" {
  if (state.pendingBlockId || state.pendingMarkerNoteId || state.calibrating) return "pass";
  return state.focus === "viewport" ? "all" : "grips";
}

export function bindPathwayEditing(input: {
  viewport: HTMLElement;
  readonly sheet: Sheet;
  readonly document: PlotDocument | undefined;
  tool: DeskTool;
  zoom: () => number;
  pointFrom: (event: PointerEvent) => Point;
  onSelectItems?: (items: readonly PickItem[]) => void;
  onEdit?: (pathwayId: string, patch: PathwayPatch) => void;
  /** Who a press belongs to now (routePress). Missing means "all". */
  press?: () => "pass" | "grips" | "all";
}): void {
  if (input.tool !== "select") return;
  let live: Live | null = null;

  const move = (event: PointerEvent): void => {
    if (!live) return;
    if (!live.moved) {
      if (Math.hypot(event.clientX - live.downX, event.clientY - live.downY) < DRAG_START_PX) return;
      live.moved = true;
      // The route's length rides beside the point while it moves (cable-length-live.ts).
      if (live.index >= 0) setRouteDrag({ pathwayId: live.pathway.id, index: live.index });
    }
    const raw = input.pointFrom(event);
    if (live.index < 0) {
      // A drag by the body moves the whole route, as it moves a Line or a Polyline.
      const dx = raw.xIn - live.grab.xIn;
      const dy = raw.yIn - live.grab.yIn;
      const key = `${dx.toFixed(4)},${dy.toFixed(4)}`;
      if (key === live.last) return;
      live.last = key;
      input.onEdit?.(live.pathway.id, { points: live.pathway.points.map((p) => ({ xIn: p.xIn + dx, yIn: p.yIn + dy })) });
      return;
    }
    let point = { xIn: live.from.xIn + raw.xIn - live.grab.xIn, yIn: live.from.yIn + raw.yIn - live.grab.yIn };
    const document = input.document;
    const device = document ? deviceAt(document, input.sheet, point) : null;
    const before = live.pathway.points[live.index - 1] ?? live.pathway.points[live.index + 1];
    if (device) point = device.at;
    else if (before && event.shiftKey) point = constrainSegmentTo15(before, point, true);
    const points = live.pathway.points.map((p, i) => (i === live!.index ? point : p));
    // A home run's closet end lands on the panel there, but does not serve it.
    const closetEnd = live.pathway.kind === "homeRun" && live.index === live.pathway.points.length - 1;
    const deviceIds = device && !closetEnd && !live.pathway.deviceIds.includes(device.id) ? [...live.pathway.deviceIds, device.id] : undefined;
    const key = `${point.xIn.toFixed(4)},${point.yIn.toFixed(4)},${deviceIds?.length ?? ""}`;
    if (key === live.last) return;
    live.last = key;
    input.onEdit?.(live.pathway.id, deviceIds ? { points, deviceIds } : { points });
  };

  const end = (): void => {
    live = null;
    setRouteDrag(null);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    window.removeEventListener("keydown", onKey, true);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape" || !live) return;
    event.preventDefault();
    event.stopPropagation();
    const was = live;
    // The write goes first, while the drag's undo step is still open.
    if (was.moved) input.onEdit?.(was.pathway.id, { points: was.pathway.points, deviceIds: was.pathway.deviceIds });
    end();
  };

  const routeAt = (event: PointerEvent, point: Point): Pathway | null => {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("[data-device-id], .handle, [data-cone-handle], [data-text-shape], .notes-frame, .marker")) return null;
    const sheet = input.sheet;
    const route = pathwayUnderPointer(sheet, point, input.zoom());
    if (!route) return null;
    const shapes = sheet.shapes.filter((shape) => !isLayerHidden(sheet.layerStates, shape.layerId));
    return topShapeUnderPointer({ shapes, point, zoom: input.zoom() }) ? null : route;
  };
  let hovered: Element | null = null;
  const hover = (next: Element | null): void => {
    if (next === hovered) return;
    hovered?.classList.remove("is-route-hover");
    next?.classList.add("is-route-hover");
    hovered = next;
  };
  input.viewport.addEventListener("pointermove", (event) => {
    const route = event.pointerType !== "touch" && !event.buttons && !live && (input.press?.() ?? "all") === "all"
      ? routeAt(event, input.pointFrom(event))
      : null;
    hover(route ? input.viewport.querySelector(`[data-pathway="${CSS.escape(route.id)}"]`) : null);
  });
  input.viewport.addEventListener("pointerleave", () => hover(null));

  input.viewport.addEventListener(
    "pointerdown",
    (event) => {
      const owner = input.press?.() ?? "all";
      if (event.button !== 0 || !input.document || owner === "pass") return;
      const target = event.target instanceof Element ? event.target : null;
      const grip = target?.closest<SVGElement>("[data-pathway-grip]");
      const sheet = input.sheet;
      if (grip) {
        const pathway = sheet.pathways?.find((item) => item.id === grip.getAttribute("data-pathway-grip"));
        const index = Number(grip.getAttribute("data-index"));
        const from = pathway?.points[index];
        if (!pathway || !from) return;
        live = { pathway, index, grab: input.pointFrom(event), from, downX: event.clientX, downY: event.clientY, moved: false, last: "" };
        window.addEventListener("keydown", onKey, true);
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", end);
        window.addEventListener("pointercancel", end);
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      if (owner === "grips") return;
      hover(null);
      const point = input.pointFrom(event);
      const pathway = routeAt(event, point);
      if (!pathway) return;
      const item: PickItem = { kind: "pathway", id: pathway.id };
      const now = selectionItems(input.document.selection);
      const keyed = clickWithKeys({ existing: now, item, groups: input.document.groups ?? [], keys: event });
      input.onSelectItems?.(keyed ?? [item]);
      if (!keyed) {
        live = { pathway, index: -1, grab: point, from: point, downX: event.clientX, downY: event.clientY, moved: false, last: "" };
        window.addEventListener("keydown", onKey, true);
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", end);
        window.addEventListener("pointercancel", end);
      }
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );
}
