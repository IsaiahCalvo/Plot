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

import { motionMs } from "../shell/motion-time.ts";

export const DOCK_HEIGHT_KEY = "plot.scheduleDockHeight";
/** The header, the find line and three rows. */
export const DOCK_MIN = 168;
/** The plan never shrinks below this. */
export const PLAN_MIN = 200;
/** Arrow keys on the edge move it this far; Shift moves it four times as far. */
export const DOCK_STEP = 24;
/** Below this width the phone sheet takes over (layout.ts `phone`). */
const PHONE_MAX = 767;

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
 * everything but the icon rail at Full width.
 */
export function dockSpan(input: { canvasLeft: number; canvasRight: number; railRight: number; windowWidth: number; wide: boolean }): { left: number; right: number } {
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
  return typeof window !== "undefined" && window.innerWidth <= PHONE_MAX;
}

function areaHeight(): number {
  const frame = document.querySelector<HTMLElement>("[data-app-frame]");
  return frame?.clientHeight || window.innerHeight;
}

/** The canvas, with a split view's insets put back: the strip runs under every pane. */
function workAreaRect(): { left: number; right: number } | undefined {
  const rect = document.querySelector<HTMLElement>(".region-desk")?.getBoundingClientRect();
  if (!rect) return undefined;
  const root = document.documentElement;
  const split = root.classList.contains("has-split");
  const left = split ? Number.parseFloat(root.style.getPropertyValue("--split-l")) || 0 : 0;
  const right = split ? Number.parseFloat(root.style.getPropertyValue("--split-r")) || 0 : 0;
  return { left: rect.left - left, right: rect.right + right };
}

let bandGlide: Animation | null = null;
let bandTarget: { height: string; left: string; right: string } | null = null;

/**
 * Fill the canvas and back: the band glides from the box it had to its new
 * one on --motion-panel (KAL-864). It eased its height, left and right, a
 * layout change on every frame. Now its new box is set at once and it is
 * moved and cut by a transform and a clip from where it stood. Growing, it
 * starts at its old top left, cut to its old width, and slides up and out;
 * shrinking, it keeps its old size for the glide and takes the new one at the
 * end, so no empty strip ever shows under it. Its bottom stays on the window's
 * edge throughout.
 */
function glideBand(dock: HTMLElement, was: DOMRect): void {
  const now = dock.getBoundingClientRect();
  const ms = motionMs("--motion-panel");
  if (ms <= 0 || typeof dock.animate !== "function" || now.width <= 0 || (Math.abs(now.top - was.top) < 1 && Math.abs(now.left - was.left) < 1 && Math.abs(now.width - was.width) < 1)) return;
  const grows = now.height >= was.height && now.width >= was.width;
  const ease = getComputedStyle(document.documentElement).getPropertyValue("--ease-out").trim() || "cubic-bezier(0.33, 1, 0.68, 1)";
  const dx = was.left - now.left;
  const dy = was.top - now.top;
  if (grows) {
    bandGlide = dock.animate(
      [
        { transform: `translate(${dx}px, ${dy}px)`, clipPath: `inset(0 ${now.width - was.width}px 0 0)` },
        { transform: "translate(0, 0)", clipPath: "inset(0 0 0 0)" },
      ],
      { duration: ms, easing: ease },
    );
    const glide = bandGlide;
    glide.finished.then(
      () => {
        if (bandGlide === glide) bandGlide = null;
      },
      () => undefined,
    );
    return;
  }
  // Shrinking: back to the old box for the glide, the new one at the end.
  const keep = { height: dock.style.height, left: dock.style.left, right: dock.style.right };
  dock.style.height = `${was.height}px`;
  dock.style.left = `${was.left}px`;
  dock.style.right = `${Math.max(0, window.innerWidth - was.right)}px`;
  const glide = dock.animate(
    [
      { transform: "translate(0, 0)", clipPath: "inset(0 0 0 0)" },
      { transform: `translate(${-dx}px, ${-dy}px)`, clipPath: `inset(0 ${Math.max(0, was.width - now.width)}px 0 0)` },
    ],
    { duration: ms, easing: ease, fill: "forwards" },
  );
  bandGlide = glide;
  const land = (): void => {
    if (bandGlide === glide) bandGlide = null;
    dock.style.height = keep.height;
    dock.style.left = keep.left;
    dock.style.right = keep.right;
    glide.cancel();
  };
  glide.finished.then(land, () => {
    // Cancelled by a newer glide or sync: the newer one set its own box.
  });
}

/** Line the dock up with the canvas and size it; also used on every resize. `ease` slides it to its new place (Fill the canvas and back). */
export function syncScheduleDock(options: { ease?: boolean } = {}): void {
  if (typeof document === "undefined") return;
  const dock = document.querySelector<HTMLElement>(".schedule-dock");
  if (!dock) return;
  const edge = dock.querySelector<HTMLElement>("[data-schedule-dock-edge]");
  if (isPhoneWidth()) {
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
  const span = dockSpan({
    canvasLeft: canvas?.left ?? 0,
    canvasRight: canvas?.right ?? window.innerWidth,
    railRight: rail?.right ?? 44,
    windowWidth: window.innerWidth,
    wide: full || Boolean(dock.querySelector(".schedule-card.is-wide")),
  });
  const box = { height: `${full ? area : height}px`, left: `${span.left}px`, right: `${span.right}px` };
  // A sync mid-glide that asks for the box it is gliding to (a paint) leaves the glide be.
  const same = bandGlide !== null && bandTarget !== null && bandTarget.height === box.height && bandTarget.left === box.left && bandTarget.right === box.right;
  if (!same || options.ease) {
    const was = options.ease && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? dock.getBoundingClientRect() : null;
    bandGlide?.cancel();
    bandGlide = null;
    dock.style.height = box.height;
    dock.style.left = box.left;
    dock.style.right = box.right;
    bandTarget = box;
    if (was) glideBand(dock, was);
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

function currentHeight(dock: HTMLElement): number {
  return dock.getBoundingClientRect().height || dockHeightFor(areaHeight(), readDockHeight());
}

function bindEdge(dock: HTMLElement, edge: HTMLElement): void {
  edge.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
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
  edge.addEventListener("dblclick", () => setHeight(null, true));
  edge.addEventListener("keydown", (event) => {
    const step = event.shiftKey ? DOCK_STEP * 4 : DOCK_STEP;
    const area = areaHeight();
    const now = currentHeight(dock);
    const next =
      event.key === "ArrowUp" ? now + step
      : event.key === "ArrowDown" ? now - step
      : event.key === "Home" ? area
      : event.key === "End" ? DOCK_MIN
      : null;
    if (event.key === "Enter") {
      event.preventDefault();
      setHeight(null, true);
    } else if (next !== null) {
      event.preventDefault();
      setHeight(next, true);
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
