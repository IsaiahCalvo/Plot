import { paintForTool } from "../document/tool-settings.ts";
import { repaintApp } from "../shell/contracts.ts";
import type { DeskTool } from "./draw-ui.ts";
import { toolSettings } from "./tool-settings-client.ts";

/**
 * AutoCAD's PLINE Arc and Line options as Rayon's in-command toggles: Line
 * draws straight segments, Arc draws each next segment as an arc that leaves
 * the last one smoothly (tangent), as PLINE's Arc does by default. While a
 * Polyline is under way, A switches to arcs and L back to lines. Each new
 * Polyline starts with lines, as PLINE does.
 */
export const polylineDraft: { arc: boolean } = { arc: false };

const esc = (value: string): string => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

const ITEMS: readonly (readonly [boolean, string, string, string])[] = [
  [false, "Line", "Straight segments", "L"],
  [true, "Arc", "Arc segments that carry on smoothly from the last one", "A"],
];

/** Line / Arc for the Polyline command. */
export function polylineModesHtml(tool: DeskTool): string {
  // A bent line has no arcs to pick: it curves through every corner.
  if (tool !== "polyline" || paintForTool(toolSettings(), "polyline").curve) return "";
  const items = ITEMS.map(
    ([arc, word, tip, key]) =>
      `<button type="button" class="seg-item" data-polyline-segment="${arc ? "arc" : "line"}" aria-pressed="${polylineDraft.arc === arc}" data-tip="${esc(tip)}" data-tip-key="${key}" aria-label="${esc(`${word}: ${tip}`)}">${word}</button>`,
  ).join("");
  return `<div class="seg" role="group" aria-label="Polyline segments">${items}</div>`;
}

/** Arc or line segments from here on; the buttons show it at once, without a repaint that would drop the draft. */
export function setPolylineArc(arc: boolean): void {
  polylineDraft.arc = arc;
  document.querySelectorAll<HTMLElement>("[data-polyline-segment]").forEach((button) => {
    button.setAttribute("aria-pressed", String((button.dataset.polylineSegment === "arc") === arc));
  });
}

export function installPolylineCommandListeners(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotPolylineCommand) return;
  marks.__plotPolylineCommand = true;
  document.addEventListener("click", (event) => {
    const which = (event.target instanceof Element ? event.target.closest<HTMLElement>("[data-polyline-segment]") : null)?.dataset.polylineSegment;
    if (which !== "arc" && which !== "line") return;
    setPolylineArc(which === "arc");
    repaintApp.peek()?.();
  });
}
