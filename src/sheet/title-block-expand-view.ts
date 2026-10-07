import { armFields } from "./title-block-fields.ts";
import { EXPAND_FLOWS, EXPAND_MIN_SCALE, expandScale, insetFor, poseOfBox, turnOf, type ExpandFlow, type Inset, type Pose } from "./title-block-expand-motion.ts";

/**
 * The DOM half of Title block Expand (title-block-expand.ts): the host over
 * the Sheet's canvas, its dim, the card and the big level copy of the title
 * block, and the poses the flight runs between.
 *
 * The host lives on <body>, fixed over `.region-desk`, so the app's repaints
 * never take it (or the caret in it) away. It sits under the floating chrome
 * (the tab card and its mode strip, z 5, and the dock, z 6) and over the
 * Sheet, so only the Sheet dims and blurs: the rails and bars stay sharp.
 */

/** The Sheet's own editable strip and its painted title block. */
export function sheetStrip(): HTMLElement | null {
  return document.querySelector<HTMLElement>(".title-strip.is-editing:not(.tb-float-strip)");
}

export function innerOf(strip: Element | null | undefined): HTMLElement | null {
  return strip?.querySelector<HTMLElement>(":scope > .tb-inner") ?? null;
}

/** A copy of the painted title block. `live` arms its fields to type in; otherwise it is a picture. */
export function copyOf(inner: HTMLElement, live: boolean): HTMLElement {
  const strip = document.createElement("div");
  strip.className = `title-strip tb-float-strip${live ? " is-editing" : " tb-flyer"}`;
  strip.style.setProperty("--tb-w", `${inner.offsetWidth}px`);
  strip.style.setProperty("--tb-h", `${inner.offsetHeight}px`);
  const copy = inner.cloneNode(true) as HTMLElement;
  for (const el of copy.querySelectorAll<HTMLElement>("[contenteditable], [tabindex]")) {
    el.removeAttribute("contenteditable");
    el.removeAttribute("tabindex");
  }
  strip.append(copy);
  if (live) {
    armFields(strip);
  } else {
    strip.setAttribute("aria-hidden", "true");
    strip.setAttribute("inert", "");
  }
  return strip;
}

export function buildHost(inner: HTMLElement): HTMLElement {
  const host = document.createElement("div");
  host.className = "tb-expand";
  host.dataset.tbExpandHost = "";
  host.innerHTML = `<div class="tb-expand-scrim" data-tb-expand-scrim></div>
    <div class="tb-expand-band"><div class="tb-expand-card" role="dialog" aria-label="Title block, big" data-tb-expand-card><div class="tb-expand-sizer"></div></div></div>`;
  host.querySelector(".tb-expand-sizer")!.append(copyOf(inner, true));
  return host;
}

export function cardOf(host: HTMLElement): HTMLElement {
  return host.querySelector<HTMLElement>("[data-tb-expand-card]")!;
}

export function floatStrip(host: HTMLElement): HTMLElement | null {
  return host.querySelector<HTMLElement>(".tb-float-strip.is-editing");
}

/**
 * Fix the host over the canvas and size the copy. The room between the tab
 * card's foot and the dock's head is where the card centers.
 */
export function placeHost(host: HTMLElement): void {
  const region = document.querySelector<HTMLElement>(".region-desk");
  const box = region?.getBoundingClientRect() ?? new DOMRect(0, 0, window.innerWidth, window.innerHeight);
  Object.assign(host.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  const tabs = [...document.querySelectorAll<HTMLElement>(".sheet-tabs")].find((el) => el.getClientRects().length > 0);
  const dock = document.querySelector<HTMLElement>(".region-tool-bar");
  const above = tabs ? Math.max(0, tabs.getBoundingClientRect().bottom - box.top) : 0;
  const dockTop = dock && dock.getClientRects().length > 0 ? dock.getBoundingClientRect().top : box.bottom;
  const below = Math.max(0, box.bottom - Math.min(box.bottom, dockTop));
  host.style.setProperty("--tb-room-top", `${Math.round(above)}px`);
  host.style.setProperty("--tb-room-bottom", `${Math.round(below)}px`);
  const strip = floatStrip(host);
  const sizer = host.querySelector<HTMLElement>(".tb-expand-sizer");
  if (!strip || !sizer) return;
  const card = cardOf(host);
  const pad = Number.parseFloat(getComputedStyle(card).paddingLeft) || 0;
  const gutter = Number.parseFloat(getComputedStyle(host).getPropertyValue("--tb-gutter")) || 16;
  const fit = fitFlow(strip, box.width - gutter * 2 - pad * 2);
  sizer.style.width = `${Math.floor(fit.w * fit.scale)}px`;
  sizer.style.height = `${Math.ceil(fit.h * fit.scale)}px`;
}

/**
 * Isaiah, 2026-10-07: "Can't you just get it to fit within the left and right
 * rails?" The copy always fits the canvas's width, with no sideways scroll. It
 * is one strip when that reads at the smallest size (`EXPAND_MIN_SCALE`, field
 * words at 12 px or more), else the same cells in two rows (the drawing's and
 * the project's boxes over the revisions and the company's), else one box under
 * the next, each no wider than the canvas.
 */
export function fitFlow(strip: HTMLElement, available: number): { flow: ExpandFlow; scale: number; w: number; h: number } {
  const inner = strip.querySelector<HTMLElement>(":scope > .tb-inner");
  let last = { flow: "row" as ExpandFlow, scale: 1, w: 0, h: 0 };
  strip.style.setProperty("--tb-fit-w", `${Math.max(1, Math.floor(available / EXPAND_MIN_SCALE) - 2)}px`);
  for (const flow of EXPAND_FLOWS) {
    strip.dataset.flow = flow;
    const w = inner?.offsetWidth ?? 0;
    const h = inner?.offsetHeight ?? 0;
    const scale = expandScale(available, w, 0, 1);
    last = { flow, scale, w, h };
    if (scale >= EXPAND_MIN_SCALE) break;
  }
  strip.style.setProperty("--tb-w", `${last.w}px`);
  strip.style.setProperty("--tb-h", `${last.h}px`);
  strip.style.setProperty("--tb-scale", String(last.scale));
  strip.style.setProperty("--desk-zoom", String(last.scale));
  return last;
}

/** The flyer takes the copy's flow and size, so the flight lands on the card's layout exactly. */
export function matchFlow(flyer: HTMLElement, host: HTMLElement): boolean {
  const strip = floatStrip(host);
  if (!strip) return false;
  for (const name of ["--tb-fit-w", "--tb-w", "--tb-h"]) flyer.style.setProperty(name, strip.style.getPropertyValue(name));
  flyer.dataset.flow = strip.dataset.flow ?? "row";
  return flyer.dataset.flow !== "row";
}

/** The scale the copy is drawn at (placeHost). */
export function floatScale(host: HTMLElement): number {
  return Number.parseFloat(floatStrip(host)?.style.getPropertyValue("--tb-scale") ?? "") || 1;
}

/** The painted title block's pose, from where it is on screen now. */
export function sheetPose(inner: HTMLElement, host: HTMLElement): Pose {
  const origin = host.getBoundingClientRect();
  return poseOfBox(inner.getBoundingClientRect(), turnOf(getComputedStyle(inner).transform), inner.offsetWidth, origin);
}

/** The copy's pose in the card, and what the card's scroll window hides of it. */
export function cardPose(host: HTMLElement): { pose: Pose; inset: Inset } {
  const origin = host.getBoundingClientRect();
  const sizer = innerOf(floatStrip(host))!.getBoundingClientRect();
  const card = cardOf(host);
  const outer = card.getBoundingClientRect();
  const clip = { left: outer.left + card.clientLeft, top: outer.top + card.clientTop, width: card.clientWidth, height: card.clientHeight };
  const scale = floatScale(host);
  return {
    pose: { cx: sizer.left + sizer.width / 2 - origin.left, cy: sizer.top + sizer.height / 2 - origin.top, rot: 0, scale },
    inset: insetFor(sizer, clip, scale),
  };
}

/** Scroll the card so `field` sits in the middle of its window. */
export function centerField(host: HTMLElement, field: Element | null): void {
  const card = cardOf(host);
  if (!field || card.scrollWidth <= card.clientWidth) return;
  const box = field.getBoundingClientRect();
  const window_ = card.getBoundingClientRect();
  card.scrollLeft += box.left + box.width / 2 - (window_.left + window_.width / 2);
}
