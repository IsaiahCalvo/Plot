import { camera, cameraApi, ZOOM_CHOICES, type ZoomChoice } from "./contracts.ts";
import { chromeState } from "./chrome-state.ts";
import { icon } from "./icons.ts";

/**
 * §2.3 and §7.5 — the zoom stepper and its menu. Version 1 shipped no zoom
 * control at all (SC-1). W1 draws it; W2 implements the camera behind
 * `cameraApi`, so this file never touches `desk.ts`.
 */

const CHOICE_LABEL: Readonly<Record<string, string>> = {
  "fit-sheet": "Fit sheet",
  "fit-width": "Fit width",
  actual: "100%",
};

const CHOICE_KEY: Readonly<Record<string, string>> = {
  "fit-sheet": "Ctrl+0",
  actual: "Ctrl+1",
};

export function choiceLabel(choice: ZoomChoice): string {
  return typeof choice === "number" ? `${Math.round(choice * 100)}%` : CHOICE_LABEL[choice] ?? String(choice);
}

/**
 * The truth about zoom is W2's. Until `camera` is published, read what the desk
 * has already written onto itself, so the readout is never a comfortable lie.
 */
export function currentZoom(): number {
  const reading = camera.get();
  if (reading.fitted || reading.zoom !== 1) {
    return reading.zoom;
  }
  if (typeof document === "undefined") {
    return reading.zoom;
  }
  const desk = document.querySelector<HTMLElement>("[data-desk]");
  const painted = desk ? Number.parseFloat(desk.style.getPropertyValue("--desk-zoom")) : Number.NaN;
  return Number.isFinite(painted) && painted > 0 ? painted : reading.zoom;
}

export function zoomPercent(): string {
  return `${Math.round(currentZoom() * 100)}%`;
}

export function renderZoomControlHtml(): string {
  const open = chromeState().flyout === "zoom";
  const live = cameraApi.peek() !== null;
  const why = live ? "" : ` title="Zoom lands with the desk rebuild"`;
  const rows = ZOOM_CHOICES.map((choice) => {
    const key = typeof choice === "string" ? CHOICE_KEY[choice] : undefined;
    const value = typeof choice === "number" ? String(choice) : choice;
    return `<button type="button" class="menu-item" role="menuitem" data-zoom-choice="${value}" ${live ? "" : "disabled"}><span>${choiceLabel(choice)}</span>${key ? `<kbd>${key}</kbd>` : ""}</button>`;
  }).join("");
  return `
    <div class="zoom" data-zoom>
      <button type="button" class="zbtn" data-zoom-step="-1" ${live ? "" : "disabled"} aria-label="Zoom out"${why || ` title="Zoom out — Ctrl+−"`}>${icon("minus", 12)}</button>
      <button type="button" class="zbtn-read num" data-zoom-readout data-flyout="zoom" aria-expanded="${open}" title="Fit sheet, Fit width, 100% and the preset steps"><span data-zoom-value>${zoomPercent()}</span>${icon("chev", 10)}</button>
      <button type="button" class="zbtn" data-zoom-step="1" ${live ? "" : "disabled"} aria-label="Zoom in"${why || ` title="Zoom in — Ctrl++"`}>${icon("plus", 12)}</button>
      <div class="popover flyout zoom-menu" role="menu" aria-label="Zoom" ${open ? "" : "hidden"}>${rows}</div>
    </div>`;
}

/** Called after every paint and whenever the camera moves. */
export function refreshZoomReadout(root: ParentNode = document): void {
  const value = root.querySelector<HTMLElement>("[data-zoom-value]");
  if (value) {
    value.textContent = zoomPercent();
  }
}

export function applyZoomChoice(raw: string): void {
  const api = cameraApi.peek();
  if (!api) {
    return;
  }
  const numeric = Number.parseFloat(raw);
  api.apply(Number.isFinite(numeric) ? numeric : (raw as ZoomChoice));
}
