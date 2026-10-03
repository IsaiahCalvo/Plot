import { geomSegments } from "../document/shapes.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { camera } from "../shell/contracts.ts";
import { editDesk } from "./edit-command.ts";
import { icon } from "../shell/icons.ts";

/**
 * Rayon's minimap (study section 4): 180 x 120 at the top-right of the
 * canvas, 8 px in, radius 9, off until Shift M. It shows the whole Sheet with
 * its Shapes and Devices in gray and the part on screen as a blue frame. A
 * click or drag on it moves the desk there.
 */

const W = 180;
const H = 120;
const PAD = 8;
let on = false;
/** Whether a minimap box is on the page, so a camera move with it off costs nothing. */
let shown = false;

function readStored(): void {
  try {
    on = window.localStorage.getItem("plot.minimap") === "on";
  } catch {
    on = false;
  }
}

export function minimapOn(): boolean {
  return on;
}

export function toggleMinimap(): void {
  on = !on;
  try {
    window.localStorage.setItem("plot.minimap", on ? "on" : "off");
  } catch {
    // A private window keeps the choice for this visit only.
  }
  paintMinimap();
}

type Fit = { scale: number; ox: number; oy: number; paperW: number; paperH: number };

function fitOf(paperW: number, paperH: number): Fit {
  const scale = Math.min((W - PAD * 2) / paperW, (H - PAD * 2) / paperH);
  return { scale, ox: (W - paperW * scale) / 2, oy: (H - paperH * scale) / 2, paperW, paperH };
}

function n(value: number): string {
  return String(Math.round(value * 10) / 10);
}

/** Paints, moves or removes the minimap. Called after every desk paint and every camera move. */
export function paintMinimap(): void {
  document.querySelectorAll<HTMLElement>("[data-minimap-toggle]").forEach((row) => {
    row.setAttribute("aria-checked", String(on));
    const glyph = row.querySelector("svg");
    if (on && !glyph) row.insertAdjacentHTML("afterbegin", icon("check", 14));
    if (!on) glyph?.remove();
  });
  const d = editDesk();
  const readout = document.querySelector<HTMLElement>("[data-canvas-readout]");
  const host = readout?.parentElement ?? null;
  let box = document.querySelector<HTMLElement>("[data-minimap]");
  host?.classList.toggle("has-minimap", on && Boolean(d?.desk.isConnected));
  shown = on && Boolean(d && host && d.desk.isConnected);
  if (!on || !d || !host || !d.desk.isConnected) {
    box?.remove();
    return;
  }
  if (!box || box.parentElement !== host) {
    box?.remove();
    host.insertAdjacentHTML("beforeend", `<div class="minimap" data-minimap role="img" aria-label="Minimap. Click to move there."></div>`);
    box = host.querySelector<HTMLElement>("[data-minimap]")!;
    bindDrag(box);
  }
  const paper = d.sheet.template.paper;
  const fit = fitOf(paper.widthIn, paper.heightIn);
  const view = viewportBoxInches(d.sheet);
  const map = (x: number, y: number): string => `${n(fit.ox + (x + view.x) * fit.scale)} ${n(fit.oy + (y + view.y) * fit.scale)}`;
  const shapes = d.sheet.shapes.map((shape) => geomSegments(shape.geom).map(([a, b]) => `M${map(a.xIn, a.yIn)}L${map(b.xIn, b.yIn)}`).join("")).join("");
  const devices = d.document.devices
    .flatMap((device) => (device.placement.kind === "placed" && device.placement.sheetId === d.sheet.id ? [device.placement] : []))
    .map((place) => `<circle class="mm-thing" cx="${map(place.xIn, place.yIn).split(" ")[0]}" cy="${map(place.xIn, place.yIn).split(" ")[1]}" r="1.4" />`)
    .join("");
  const seen = visibleRect(d.desk, fit);
  const frozen = sheetFrozen();
  box.classList.toggle("is-frozen", frozen);
  box.title = frozen ? "The Sheet stays still in Viewport mode. Press Done, then click here to move around it." : "";
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
    <rect class="mm-paper" x="${n(fit.ox)}" y="${n(fit.oy)}" width="${n(paper.widthIn * fit.scale)}" height="${n(paper.heightIn * fit.scale)}" rx="1" />
    <path class="mm-lines" d="${shapes}" />${devices}
    ${seen ? `<rect class="mm-view" x="${n(seen.x)}" y="${n(seen.y)}" width="${n(seen.w)}" height="${n(seen.h)}" />` : ""}
  </svg>`;
}

function paperRect(desk: HTMLElement): DOMRect | null {
  const paper = desk.querySelector<HTMLElement>("[data-paper]");
  return paper ? paper.getBoundingClientRect() : null;
}

function visibleRect(desk: HTMLElement, fit: Fit): { x: number; y: number; w: number; h: number } | null {
  const paper = paperRect(desk);
  if (!paper || paper.width <= 0) return null;
  const view = desk.getBoundingClientRect();
  const perIn = paper.width / fit.paperW;
  const x0 = Math.max(0, (view.left - paper.left) / perIn);
  const y0 = Math.max(0, (view.top - paper.top) / perIn);
  const x1 = Math.min(fit.paperW, (view.right - paper.left) / perIn);
  const y1 = Math.min(fit.paperH, (view.bottom - paper.top) / perIn);
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: fit.ox + x0 * fit.scale, y: fit.oy + y0 * fit.scale, w: (x1 - x0) * fit.scale, h: (y1 - y0) * fit.scale };
}

/** Center the desk on the paper point under a minimap press. */
function moveTo(box: HTMLElement, event: PointerEvent): void {
  const d = editDesk();
  if (!d) return;
  const paper = paperRect(d.desk);
  if (!paper) return;
  const size = d.sheet.template.paper;
  const fit = fitOf(size.widthIn, size.heightIn);
  const at = box.getBoundingClientRect();
  const xIn = ((event.clientX - at.left) * (W / at.width) - fit.ox) / fit.scale;
  const yIn = ((event.clientY - at.top) * (H / at.height) - fit.oy) / fit.scale;
  const perIn = paper.width / size.widthIn;
  const view = d.desk.getBoundingClientRect();
  d.desk.scrollBy({ left: paper.left + xIn * perIn - (view.left + view.width / 2), top: paper.top + yIn * perIn - (view.top + view.height / 2) });
}

/** Viewport mode freezes the Sheet camera (only the plan inside the frame moves), so the minimap leaves it be. */
function sheetFrozen(): boolean {
  return Boolean(editDesk()?.desk.classList.contains("is-plan-camera"));
}

function bindDrag(box: HTMLElement): void {
  box.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (sheetFrozen()) return;
    box.setPointerCapture(event.pointerId);
    moveTo(box, event);
    const up = (): void => {
      box.removeEventListener("pointermove", move);
      box.removeEventListener("pointerup", up);
      box.removeEventListener("pointercancel", up);
    };
    // A move with no button down (a lost pointerup) ends the drag, so a hover never pans.
    function move(next: PointerEvent): void {
      if (next.buttons === 0) up();
      else moveTo(box, next);
    }
    box.addEventListener("pointermove", move);
    box.addEventListener("pointerup", up);
    box.addEventListener("pointercancel", up);
  });
}

export function bindMinimap(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotMinimap) return;
  marks.__plotMinimap = true;
  readStored();
  // A zoom notch moves the camera several times in one frame; the minimap
  // follows once a frame, and not at all while it is off (critique 5, finding 3).
  let queued = false;
  camera.onChange(() => {
    if (!on && !shown) return;
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      paintMinimap();
    });
  });
}
