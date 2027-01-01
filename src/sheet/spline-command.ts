import type { SplineKnots, SplineMethod } from "../document/spline.ts";
import { repaintApp } from "../shell/contracts.ts";
import type { DeskTool } from "./draw-ui.ts";

/**
 * SPLINE's options as Rayon's in-command toggles (Autodesk Help, "SPLINE (Command)"): Method, Fit or
 * CV ("SPLMETHOD"), and for Fit the Knots, Chord, Square root or Uniform ("SPLKNOTS"). They hold
 * for the next spline too, as AutoCAD's system variables do.
 */
export const splineDraft: { method: SplineMethod; knots: SplineKnots } = { method: "fit", knots: "chord" };

const METHODS: readonly (readonly [SplineMethod, string, string])[] = [
  ["fit", "Fit", "Fit points: the spline passes through each click"],
  ["cv", "CV", "Control vertices: the spline is pulled toward each click"],
];
const KNOTS: readonly (readonly [SplineKnots, string, string])[] = [
  ["chord", "Chord", "Knots by the distance between points"],
  ["sqrt", "Square root", "Centripetal knots: usually gentler curves"],
  ["uniform", "Uniform", "Equal knots: can overshoot"],
];

const esc = (value: string): string => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

function seg(attr: string, label: string, items: readonly (readonly [string, string, string])[], on: string): string {
  return `<div class="seg" role="group" aria-label="${esc(label)}">${items
    .map(([value, word, tip]) => `<button type="button" class="seg-item" ${attr}="${value}" aria-pressed="${on === value}" data-tip="${esc(tip)}" aria-label="${esc(`${word}: ${tip}`)}">${esc(word)}</button>`)
    .join("")}</div>`;
}

export function splineModesHtml(tool: DeskTool): string {
  if (tool !== "spline") return "";
  return seg("data-spline-method", "Spline method", METHODS, splineDraft.method) + (splineDraft.method === "fit" ? seg("data-spline-knots", "Knots", KNOTS, splineDraft.knots) : "");
}

export function installSplineCommandListeners(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof document === "undefined" || marks.__plotSplineCommand) return;
  marks.__plotSplineCommand = true;
  document.addEventListener("click", (event) => {
    const from = event.target instanceof Element ? event.target : null;
    const method = from?.closest<HTMLElement>("[data-spline-method]")?.dataset.splineMethod;
    if (method === "fit" || method === "cv") {
      splineDraft.method = method;
      repaintApp.peek()?.();
      return;
    }
    const knots = from?.closest<HTMLElement>("[data-spline-knots]")?.dataset.splineKnots;
    if (knots === "chord" || knots === "sqrt" || knots === "uniform") {
      splineDraft.knots = knots;
      repaintApp.peek()?.();
    }
  });
}
