/**
 * The schedule dock: the open schedule sits in a band under the canvas, so the
 * plan stays in view above it (Bluebeam's Markups list, Revit's schedule beside
 * the sheet; tables.md rule 13). He drags its top edge to make it taller or
 * shorter, and this browser keeps the height. Full width runs the band under
 * the side panels too. The phone keeps its full-screen sheet (panels.css).
 *
 * The dock is fixed to the window, outside the frame, so this lines it up with
 * the canvas region and sets `--sc-dock-h` on the root. The canvas regions take
 * that as a bottom margin (panels.css), the desk shrinks, and the desk's own
 * observer fits the Sheet again when it was at Fit.
 */

import { isPhoneWindow } from "../shell/layout.ts";
import { easeEdge, type EdgeEase } from "../shell/edge-ease.ts";
import { motionMs } from "../shell/motion-time.ts";
import { workAreaOf } from "../shell/work-area.ts";

export const DOCK_HEIGHT_KEY = "plot.scheduleDockHeight";
/** The header, the find line and three rows. */
export const DOCK_MIN = 168;
/** The plan never shrinks below this. */
export const PLAN_MIN = 200;
/** Arrow keys on the edge move it this far; Shift moves it four times as far. */
export const DOCK_STEP = 24;

/** §2.6: `min(420px, 55%)` of the area the desk and the dock share. */
export function defaultDockHeight(area: number): number {
  return Math.round(Math.min(420, area * 0.55));
}

/** A height that leaves the plan room and still shows a few rows. */
export function clampDockHeight(height: number, area: number): number {
  const max = Math.max(DOCK_MIN, area - PLAN_MIN);
  return Math.round(Math.min(max, Math.max(DOCK_MIN, height)));
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function store(): Store | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

/** The height he left the dock at in this browser, or null. Never throws. */
export function readDockHeight(storage: Store | null = store()): number | null {
  try {
    const raw = storage?.getItem(DOCK_HEIGHT_KEY);
    const value = raw ? Number(raw) : NaN;
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

/** Keep the height for next time. A private window forgets it; nothing breaks. */
export function writeDockHeight(height: number | null, storage: Store | null = store()): void {
  try {
    if (height === null) storage?.removeItem(DOCK_HEIGHT_KEY);
    else storage?.setItem(DOCK_HEIGHT_KEY, String(Math.round(height)));
  } catch {
    // Storage blocked: the dock still sizes now.
  }
}

/** The height to draw at: his, else the default, always clamped to the area. */
export function dockHeightFor(area: number, stored: number | null): number {
  return clampDockHeight(stored ?? defaultDockHeight(area), area);
}

/**
 * Where the band sits across the window: under the canvas, or under
 * everything but the icon rail at Full width. Filled to the canvas it stops at
 * the strip of icons on the right too, `stripLeft`.
 */
export function dockSpan(input: { canvasLeft: number; canvasRight: number; railRight: number; windowWidth: number; wide: boolean; stripLeft?: number }): { left: number; right: number } {
  if (input.stripLeft !== undefined) return { left: Math.round(input.railRight), right: Math.max(0, Math.round(input.windowWidth - input.stripLeft)) };
  if (input.wide) return { left: Math.round(input.railRight), right: 0 };
  return { left: Math.round(input.canvasLeft), right: Math.max(0, Math.round(input.windowWidth - input.canvasRight)) };
}

/** The dock's top edge: drag it, or focus it and press the arrow keys. */
export function scheduleDockEdgeHtml(): string {
  return `<div class="sc-dock-edge" data-schedule-dock-edge role="separator" aria-orientation="horizontal" tabindex="0" aria-label="Schedule height" title="Drag to make the schedule taller or shorter. Double-click to reset."></div>`;
}

let observed: { el: Element; observer: ResizeObserver } | null = null;
let windowHooked = false;
let liveHeight: number | null = null;

function isPhoneWidth(): boolean {
  return isPhoneWindow();
}

function areaHeight(): number {
  const frame = document.querySelector<HTMLElement>("[data-app-frame]");
  return frame?.clientHeight || window.innerHeight;
}

/** The canvas, with a split view's or the whole set's insets put back: the strip runs under every pane and page. */
function workAreaRect(): { left: number; right: number } | undefined {
  const desk = document.querySelector<HTMLElement>(".region-desk");
  if (!desk) return undefined;
  const rect = workAreaOf(desk);
  const root = document.documentElement;
  const split = root.classList.contains("has-split");
  const left = split ? Number.parseFloat(root.style.getPropertyValue("--split-l")) || 0 : 0;
  const right = split ? Number.parseFloat(root.style.getPropertyValue("--split-r")) || 0 : 0;
  return { left: rect.left - left, right: rect.right + right };
}

type BandBox = { height: string; left: string; right: string };
let bandGlide: { dock: HTMLElement; animation: Animation; from: DOMRect; to: DOMRect } | null = null;
let bandTarget: BandBox | null = null;

function visibleBand(dock: HTMLElement): DOMRect {
  if (bandGlide?.dock !== dock) return dock.getBoundingClientRect();
  const { animation, from, to } = bandGlide;
  const t = animation.effect?.getComputedTiming().progress ?? 0;
  const at = (start: number, end: number): number => start + (end - start) * t;
  return new DOMRect(at(from.left, to.left), at(from.top, to.top), at(from.width, to.width), at(from.height, to.height));
}

function stopBandGlide(): void {
  if (!bandGlide) return;
  bandGlide.animation.cancel();
  bandGlide.dock.classList.remove("is-fill-gliding");
  bandGlide = null;
}

/** Move all three edges in one glide. The larger box holds the grid while the clip reveals it. */
/** The table took its new place: the picked rows' bar follows (selection-bar.ts). It stayed behind, over the rows. */
function moved(): void {
  document.dispatchEvent(new Event("plot-bars-moved"));
}

function glideBand(dock: HTMLElement, was: DOMRect, box: BandBox): void {
  const now = dock.getBoundingClientRect();
  const ms = motionMs("--motion-panel");
  if (ms <= 0 || typeof dock.animate !== "function" || now.width <= 0 ||
      (Math.abs(now.top - was.top) < 1 && Math.abs(now.left - was.left) < 1 && Math.abs(now.width - was.width) < 1)) {
    dock.classList.remove("is-fill-gliding");
    moved();
    return;
  }
  // While it glides the bar has no place of its own.
  document.querySelector<HTMLElement>("[data-selection-bar]")?.setAttribute("hidden", "");
  const width = Math.max(was.width, now.width);
  const height = Math.max(was.height, now.height);
  dock.style.height = `${height}px`;
  dock.style.right = `${window.innerWidth - now.left - width}px`;
  const base = dock.getBoundingClientRect();
  const keyframe = (rect: DOMRect): Keyframe => ({
    transform: `translate(${rect.left - base.left}px, ${rect.top - base.top}px)`,
    clipPath: `inset(0 ${width - rect.width}px ${height - rect.height}px 0)`,
  });
  const easing = getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim() || "cubic-bezier(0.33, 1, 0.68, 1)";
  const animation = dock.animate([keyframe(was), keyframe(now)], { duration: ms, easing, fill: "both" });
  bandGlide = { dock, animation, from: was, to: now };
  void animation.finished.then(() => {
    if (bandGlide?.animation !== animation) return;
    Object.assign(dock.style, box);
    // Commit the final box before re-enabling the left panel's CSS transition.
    dock.getBoundingClientRect();
    stopBandGlide();
    moved();
  }, () => undefined);
}

/** Line the dock up with the canvas and size it; also used on every resize. `ease` slides it to its new place (Fill the canvas and back). */
export function syncScheduleDock(options: { ease?: boolean } = {}): void {
  if (typeof document === "undefined") return;
  const dock = document.querySelector<HTMLElement>(".schedule-dock");
  if (!dock) return;
  const edge = dock.querySelector<HTMLElement>("[data-schedule-dock-edge]");
  if (isPhoneWidth()) {
    stopBandGlide();
    dock.style.removeProperty("height");
    dock.style.removeProperty("left");
    dock.style.removeProperty("right");
    return;
  }
  const area = areaHeight();
  const height = clampDockHeight(liveHeight ?? readDockHeight() ?? defaultDockHeight(area), area);
  // Filled to the canvas, the dock covers the plan and leaves its band size
  // alone, so the plan never refits under it and comes back as it was.
  const full = Boolean(dock.querySelector(".schedule-card.is-full"));
  document.documentElement.style.setProperty("--sc-dock-h", `${height}px`);
  document.documentElement.classList.toggle("is-schedule-full", full);
  const canvas = workAreaRect();
  const rail = document.querySelector<HTMLElement>(".icon-rail")?.getBoundingClientRect();
  // Filled, it stops under the tab strip across the top and beside the strip of icons on the right.
  const top = Math.max(0, rail?.top ?? 0);
  const strip = full ? document.querySelector<HTMLElement>(".right-strip")?.getBoundingClientRect() : undefined;
  const span = dockSpan({
    canvasLeft: canvas?.left ?? 0,
    canvasRight: canvas?.right ?? window.innerWidth,
    railRight: rail?.right ?? 48,
    windowWidth: window.innerWidth,
    wide: full || Boolean(dock.querySelector(".schedule-card.is-wide")),
    ...(strip && strip.width > 0 ? { stripLeft: strip.left } : {}),
  });
  const box = { height: `${full ? area - top : height}px`, left: `${span.left}px`, right: `${span.right}px` };
  // A sync mid-glide that asks for the box it is gliding to (a paint) leaves the glide be.
  const same = bandGlide?.dock === dock && bandTarget !== null && bandTarget.height === box.height && bandTarget.left === box.left && bandTarget.right === box.right;
  if (!same || options.ease) {
    const was = options.ease && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? visibleBand(dock) : null;
    stopBandGlide();
    dock.classList.toggle("is-fill-gliding", options.ease === true);
    Object.assign(dock.style, box);
    bandTarget = box;
    if (was) glideBand(dock, was, box);
    else if (options.ease) {
      dock.getBoundingClientRect();
      dock.classList.remove("is-fill-gliding");
      moved();
    }
  }
  if (edge) {
    edge.setAttribute("aria-valuemin", String(DOCK_MIN));
    edge.setAttribute("aria-valuemax", String(Math.max(DOCK_MIN, area - PLAN_MIN)));
    edge.setAttribute("aria-valuenow", String(height));
  }
}

function setHeight(height: number | null, keep: boolean): void {
  liveHeight = height === null ? null : clampDockHeight(height, areaHeight());
  // Kept first: a reset (double-click, Enter) read the old kept height back and stayed put.
  if (keep) {
    writeDockHeight(liveHeight);
    liveHeight = null;
  }
  syncScheduleDock();
}

/** A reset or a key's step under way: the next key steps on from where it is headed. */
let gliding: { ease: EdgeEase; to: number } | null = null;

/**
 * Double-click, Enter, Home, End and the arrows glide the edge to its new
 * height on --motion-panel, as a drag would move it (KAL-864): it jumped there
 * in one frame, and the plan with it. `height` null is the default height.
 */
function glideHeight(dock: HTMLElement, height: number | null): void {
  gliding?.ease.cancel();
  const area = areaHeight();
  const to = height === null ? dockHeightFor(area, null) : clampDockHeight(height, area);
  const run: { ease: EdgeEase; to: number } = { ease: { cancel: () => undefined }, to };
  gliding = run;
  run.ease = easeEdge(currentHeight(dock), to, (value) => setHeight(value, false), () => {
    if (gliding !== run) return;
    gliding = null;
    setHeight(height === null ? null : to, true);
  });
}

function currentHeight(dock: HTMLElement): number {
  return dock.getBoundingClientRect().height || dockHeightFor(areaHeight(), readDockHeight());
}

function bindEdge(dock: HTMLElement, edge: HTMLElement): void {
  edge.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    gliding?.ease.cancel();
    gliding = null;
    const startY = event.clientY;
    const startH = currentHeight(dock);
    let frame = 0;
    let lastY = startY;
    edge.setPointerCapture?.(event.pointerId);
    dock.classList.add("is-resizing");
    const move = (e: PointerEvent): void => {
      lastY = e.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setHeight(startH + (startY - lastY), false);
      });
    };
    const up = (): void => {
      if (frame) cancelAnimationFrame(frame);
      edge.removeEventListener("pointermove", move);
      edge.removeEventListener("pointerup", up);
      edge.removeEventListener("pointercancel", up);
      dock.classList.remove("is-resizing");
      setHeight(startH + (startY - lastY), true);
    };
    edge.addEventListener("pointermove", move);
    edge.addEventListener("pointerup", up);
    edge.addEventListener("pointercancel", up);
  });
  edge.addEventListener("dblclick", () => glideHeight(dock, null));
  edge.addEventListener("keydown", (event) => {
    const step = event.shiftKey ? DOCK_STEP * 4 : DOCK_STEP;
    const area = areaHeight();
    const now = gliding ? gliding.to : currentHeight(dock);
    const next =
      event.key === "ArrowUp" ? now + step
      : event.key === "ArrowDown" ? now - step
      : event.key === "Home" ? area
      : event.key === "End" ? DOCK_MIN
      : null;
    if (event.key === "Enter") {
      event.preventDefault();
      glideHeight(dock, null);
    } else if (next !== null) {
      event.preventDefault();
      glideHeight(dock, next);
    }
  });
}

/** After each paint that drew the dock: size it, wire its edge, watch the canvas. */
export function bindScheduleDock(root?: ParentNode): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  // Opening a Schedule binds the dock alone (main.ts schedulePaint), so the root may be the dock itself:
  // it was missed, and the dock sat 12 px off the canvas until the first edit lined it up.
  const dock = root instanceof HTMLElement && root.matches(".schedule-dock") ? root : (root ?? document).querySelector<HTMLElement>(".schedule-dock");
  if (!dock) return;
  const edge = dock.querySelector<HTMLElement>("[data-schedule-dock-edge]");
  if (edge && edge.dataset.bound !== "1") {
    edge.dataset.bound = "1";
    bindEdge(dock, edge);
  }
  if (!windowHooked) {
    windowHooked = true;
    window.addEventListener("resize", () => syncScheduleDock());
  }
  const canvas = document.querySelector(".region-desk");
  if (canvas && observed?.el !== canvas && typeof ResizeObserver === "function") {
    observed?.observer.disconnect();
    const observer = new ResizeObserver(() => syncScheduleDock());
    observer.observe(canvas);
    observed = { el: canvas, observer };
  }
  syncScheduleDock();
}

/**
 * Set the height before the first paint, so a reload draws the desk at its
 * final size at once and the desk never fits twice.
 */
export function primeScheduleDock(): void {
  if (typeof document === "undefined" || typeof window === "undefined" || isPhoneWidth()) return;
  const height = dockHeightFor(window.innerHeight, readDockHeight());
  document.documentElement.style.setProperty("--sc-dock-h", `${height}px`);
}

primeScheduleDock();
