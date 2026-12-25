import { deviceField, type Device } from "../document/device.ts";
import { rawRunAllowanceFt } from "../document/cable-allowances.ts";
import type { Point } from "../document/geom.ts";
import { deviceRunOn, pathwayFeet, planScaleOf, type CableRounding } from "../document/pathways.ts";
import type { Sheet } from "../document/sheet.ts";
import { pillSvg, px as screenPx } from "./canvas-feedback.ts";

/**
 * Cable lengths that follow a drag as it happens (Isaiah, 2026-10-02: "When I
 * adjust the cable length, I want to see the cable length value change
 * dynamically."). A drag writes the routes every frame but repaints only the
 * Pathways, so the lengths in the right panel and a pill beside the dragged
 * point are written in place, from the same arithmetic the panel uses.
 */

/** A route's length along its points, as the panel says it. */
export function routeLengthText(points: readonly Point[], sheet: Pick<Sheet, "viewport">): string {
  const feet = pathwayFeet(points, planScaleOf(sheet));
  return feet === null ? "No scale" : `${feet} ft`;
}

/** A served Device's cable to the closet end, or null when no route serves it. */
export function deviceRunText(sheet: Sheet, device: Device, rounding: CableRounding = "up", host?: object): string | null {
  const run = deviceRunOn(sheet, device, rounding, host ? rawRunAllowanceFt(host, deviceField(device, "mountHeight")) : 0);
  if (!run) return null;
  return run.lengthFt === null ? "No scale" : `${run.lengthFt} ft`;
}

/** `data-live-length` on a panel value: `pathway:<id>` or `run:<device id>`. */
export function liveLengthAttr(kind: "pathway" | "run", id: string): string {
  return `data-live-length="${kind}:${id.replaceAll('"', "&quot;")}"`;
}

/** Every live length under `root`, worked out again from this Sheet and these Devices. */
export function paintLiveLengths(root: ParentNode, sheet: Sheet, devices: readonly Device[], rounding: CableRounding = "up", host?: object): void {
  for (const node of root.querySelectorAll<HTMLElement>("[data-live-length]")) {
    const [kind, ...rest] = (node.dataset.liveLength ?? "").split(":");
    const id = rest.join(":");
    let text: string | null = null;
    if (kind === "pathway") {
      const pathway = (sheet.pathways ?? []).find((item) => item.id === id);
      text = pathway ? routeLengthText(pathway.points, sheet) : null;
    } else if (kind === "run") {
      const device = devices.find((item) => item.id === id);
      text = device ? deviceRunText(sheet, device, rounding, host) : null;
    }
    if (text === null) continue;
    if (node.textContent !== text) node.textContent = text;
  }
}

/** The point being dragged on a route, so its layer paints a length pill there. */
let dragging: { pathwayId: string; index: number } | null = null;

export function setRouteDrag(next: { pathwayId: string; index: number } | null): void {
  dragging = next;
}

/** The pill beside the dragged point: the whole route's length, live. Px units of the layer. */
export function routeDragPillSvg(pathwayId: string, points: readonly Point[], sheet: Sheet, px: number, zoom: number): string {
  if (!dragging || dragging.pathwayId !== pathwayId) return "";
  const at = points[dragging.index];
  if (!at) return "";
  // Above and right of the grip, clear of the pointer.
  const lift = screenPx(22, zoom);
  return `<g class="route-length-pill" data-route-length>${pillSvg({ x: at.xIn * px + lift, y: at.yIn * px - lift }, routeLengthText(points, sheet), 0, zoom)}</g>`;
}
