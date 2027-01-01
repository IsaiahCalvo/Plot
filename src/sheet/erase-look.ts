import type { Point } from "../document/shapes.ts";
import { ERASER_LOOK_CURSOR, smoothTrailPath, trailWidths } from "../vendor/survey-feel/eraserLook.js";
import { PX_PER_IN } from "./camera.ts";

/**
 * Survey's eraser (eraserLook.js, mirrored): a gray band as wide as the eraser follows the drag, and
 * each mark it will take whole is lit in orange-red. Nothing leaves the page until the button is up.
 */
const LIT = "erase-halo";

export function eraseCursor(desk: HTMLElement, on: boolean): void {
  if (on) desk.style.setProperty("--erase-cursor", ERASER_LOOK_CURSOR);
  else desk.style.removeProperty("--erase-cursor");
}

/** Paint the band along the drag. `scale` is screen px for one px of the page. */
export function paintEraseTrail(overlay: SVGSVGElement, path: readonly Point[], radiusIn: number, scale: number): void {
  const d = smoothTrailPath(path.map((point) => ({ x: point.xIn * PX_PER_IN, y: point.yIn * PX_PER_IN })));
  const width = trailWidths(radiusIn * PX_PER_IN, scale);
  overlay.replaceChildren();
  if (!d) return;
  overlay.insertAdjacentHTML(
    "beforeend",
    `<g class="erase-trail"><path class="erase-trail-edge" d="${d}" stroke-width="${width.outer}" /><path class="erase-trail-middle" d="${d}" stroke-width="${width.inner}" /></g>`,
  );
}

/** Light the marks the drag will take whole. */
export function lightErased(desk: HTMLElement, ids: readonly string[]): void {
  for (const id of ids) {
    const mark = desk.querySelector(`.shape-mark[data-shape-id="${CSS.escape(id)}"]`);
    if (!mark || mark.querySelector(`:scope > .${LIT}`)) continue;
    for (const line of [...mark.querySelectorAll<SVGElement>(":scope .shape-stroke")]) {
      const halo = line.cloneNode(false) as SVGElement;
      const ink = line.style.getPropertyValue("--ink-w");
      for (const name of [...halo.getAttributeNames()]) {
        if (name === "class" || name === "style" || name === "fill" || /^(data-|stroke|marker|clip)/.test(name)) halo.removeAttribute(name);
      }
      halo.setAttribute("class", LIT);
      if (ink) halo.style.setProperty("--ink-w", ink);
      mark.append(halo);
    }
  }
}

export function clearErase(desk: HTMLElement, overlay: SVGSVGElement | null): void {
  overlay?.replaceChildren();
  desk.querySelectorAll(`.${LIT}`).forEach((node) => node.remove());
}
