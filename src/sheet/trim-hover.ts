import type { Device } from "../document/device.ts";
import type { Point } from "../document/geom.ts";
import type { Sheet } from "../document/sheet.ts";
import { trimPreviewRuns } from "../document/trim-preview.ts";
import { PX_PER_IN } from "./camera.ts";
import { px } from "./canvas-feedback.ts";
import { editOverlay, paintEditOverlay } from "./edit-preview.ts";

/**
 * D#13: with Trim armed, the piece a click throws away lights red under the
 * pointer, as the two-point Break shows its cut (edit.css `.edit-cut`).
 */

/** The red dashed runs of the piece that would go. */
export function trimCutSvg(runs: readonly (readonly Point[])[], zoom: number): string {
  if (runs.length === 0) return "";
  const d = runs.map((run) => run.map((p, i) => `${i ? "L" : "M"}${Math.round(p.xIn * PX_PER_IN * 100) / 100} ${Math.round(p.yIn * PX_PER_IN * 100) / 100}`).join("")).join("");
  return `<g class="edit-cut" data-trim-cut stroke-width="${px(3, zoom)}" stroke-dasharray="${px(4, zoom)} ${px(3, zoom)}"><path d="${d}" /></g>`;
}

export function bindTrimHover(input: {
  desk: HTMLElement;
  viewport: HTMLElement;
  sheet: () => Sheet;
  devices: () => readonly Device[];
  zoom: () => number;
  pointFromEvent: (event: PointerEvent) => Point;
}): void {
  let frame = 0;
  let last: Point | null = null;
  const clear = (): void => {
    last = null;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    paintEditOverlay(editOverlay(input.desk, input.sheet()), "", "", input.zoom());
  };
  input.viewport.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || event.buttons !== 0) return;
    last = input.pointFromEvent(event);
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!last) return;
      const sheet = input.sheet();
      const zoom = input.zoom();
      const hit = trimPreviewRuns({ sheet, devices: input.devices(), point: last, zoom });
      paintEditOverlay(editOverlay(input.desk, sheet), "", hit ? trimCutSvg(hit.runs, zoom) : "", zoom);
    });
  });
  input.viewport.addEventListener("pointerleave", clear);
  // The click trims: the piece is gone, so its light goes with it until the pointer moves again.
  input.viewport.addEventListener("pointerdown", clear, true);
}
