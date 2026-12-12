import { armFields } from "./title-block-fields.ts";
import { dropEmptyJobLine } from "./title-block-job-line.ts";
import { expandScale, insetFor, poseOfBox, turnOf, type Inset, type Pose } from "./title-block-expand-motion.ts";
import { FIT_CAM, cardSize, clampCardCam, copySize, type CardCam, type CardFrame } from "./title-block-expand-zoom.ts";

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
  // The flight carries what prints: the empty job number line is only a place to type.
  if (!live) dropEmptyJobLine(copy);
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
  const inner = innerOf(strip);
  const band = host.querySelector<HTMLElement>(".tb-expand-band");
  if (!strip || !inner || !band) return;
  const card = cardOf(host);
  const pad = Number.parseFloat(getComputedStyle(card).paddingLeft) || 0;
  const gutter = Number.parseFloat(getComputedStyle(host).getPropertyValue("--tb-gutter")) || 16;
  const room = band.getBoundingClientRect();
  const w = inner.offsetWidth;
  frames.set(host, {
    stripW: w,
    stripH: inner.offsetHeight,
    fit: expandScale(box.width - gutter * 2 - pad * 2, w),
    pad,
    roomW: room.width,
    roomH: room.height,
    roomLeft: room.left,
    roomTop: room.top,
  });
  setCardCam(host, cardCamOf(host));
}

/** The room the card sits in, on screen, with what the camera needs (title-block-expand-zoom.ts). */
export type HostFrame = CardFrame & { readonly roomLeft: number; readonly roomTop: number };

const frames = new WeakMap<HTMLElement, HostFrame>();
const cams = new WeakMap<HTMLElement, CardCam>();

/** The frame `placeHost` last measured: a gesture reads it without a layout. */
export function hostFrame(host: HTMLElement): HostFrame | null {
  return frames.get(host) ?? null;
}

export function cardCamOf(host: HTMLElement): CardCam {
  return cams.get(host) ?? FIT_CAM;
}

/**
 * Put the card's camera on screen: the copy at its zoom, its middle where the
 * camera says. Returns the camera as kept (clamped).
 */
export function setCardCam(host: HTMLElement, wanted: CardCam): CardCam {
  const frame = frames.get(host);
  const strip = floatStrip(host);
  const sizer = host.querySelector<HTMLElement>(".tb-expand-sizer");
  if (!frame || !strip || !sizer) return wanted;
  const cam = clampCardCam(wanted, frame);
  cams.set(host, cam);
  const scale = String(frame.fit * cam.k);
  if (strip.style.getPropertyValue("--tb-scale") !== scale) {
    strip.style.setProperty("--tb-scale", scale);
    strip.style.setProperty("--desk-zoom", scale);
    const copy = copySize(frame, cam.k);
    sizer.style.width = `${copy.w}px`;
    sizer.style.height = `${copy.h}px`;
  }
  // Placed by the copy's true middle and not snapped to whole px: half a px lost at the fit is two at four times.
  const size = cardSize(frame, cam.k);
  const px = (value: number): string => `${Math.round(value * 100) / 100}px`;
  const move = `${px((frame.roomW - size.w) / 2 + cam.x)} ${px((frame.roomH - size.h) / 2 + cam.y)}`;
  const card = cardOf(host);
  if (card.style.translate !== move) card.style.translate = move;
  return cam;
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

/** The copy's pose in the card, and what the canvas hides of it when it is zoomed past the canvas. */
export function cardPose(host: HTMLElement): { pose: Pose; inset: Inset } {
  const origin = host.getBoundingClientRect();
  const sizer = innerOf(floatStrip(host))!.getBoundingClientRect();
  const clip = { left: origin.left, top: origin.top, width: origin.width, height: origin.height };
  const scale = floatScale(host);
  return {
    pose: { cx: sizer.left + sizer.width / 2 - origin.left, cy: sizer.top + sizer.height / 2 - origin.top, rot: 0, scale },
    inset: insetFor(sizer, clip, scale),
  };
}
