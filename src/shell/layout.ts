/**
 * The application frame, version 3: Rayon's layout. A 44px icon rail and one
 * 264px left panel, the canvas, and the 264px properties panel. The dock, the
 * sheet tabs and the toast float over the canvas in regions of their own, so
 * each can be laid out without touching the desk.
 *
 * Region order is the reading and tab order: the tab strip across the top
 * (open jobs, then Share and Issue), rail and panel, the tabs over the canvas,
 * the canvas, the dock, the properties panel, then the phone's bar.
 */

export const REGIONS = ["top-bar", "left-rail", "canvas-top", "desk", "tool-bar", "right-rail", "phone"] as const;

export type RegionName = (typeof REGIONS)[number];

export type RegionHtml = Partial<Record<RegionName, string>>;

/**
 * Every surface that is chrome, not paper. A press on one of these is not a
 * press on the desk: the desk treats a stray press as a click on the paper,
 * clears the selection and repaints, and a press that straddles a repaint fires
 * no `click` at all. `main.ts` and `desk.ts` both bail on this list.
 */
export const CHROME_SURFACES =
  ".top-bar, .right-strip, .icon-rail, .left-panel, .props-panel, .dock-slot, .command-line, .sheet-tabs, .canvas-readout, .toast-stack, .rail, .phone-bottom, .phone-drawer, .phone-chip, .popover, .flyout, .dialog, .toast, .tooltip, .split-host";

/** §2.8. `phone` is below 768; the desk never goes under 320px wide. */
export const BREAKPOINTS = [
  { name: "wide", min: 1280 },
  { name: "medium", min: 1024 },
  { name: "narrow", min: 768 },
  { name: "phone", min: 0 },
] as const;

export type BreakpointName = (typeof BREAKPOINTS)[number]["name"];

export function breakpointFor(width: number): BreakpointName {
  return (BREAKPOINTS.find((stop) => width >= stop.min) ?? BREAKPOINTS[BREAKPOINTS.length - 1]!).name;
}

/** Survey's phone rule: the device's short side is under 600px, held either way, and a finger is its main pointer. Never a narrow desktop window or an enlarged laptop (KAL-1056). */
export const PHONE_DEVICE_QUERY = "(max-device-width: 599px) and (pointer: coarse), (max-device-height: 599px) and (pointer: coarse)";

/** The window's own stop. A phone keeps the phone layout when it is held sideways, though it is then over 768 wide (issue 889). */
export function windowBreakpoint(): BreakpointName {
  if (typeof window === "undefined") return breakpointFor(1440);
  return window.matchMedia?.(PHONE_DEVICE_QUERY).matches ? "phone" : breakpointFor(window.innerWidth);
}

export function isPhoneWindow(): boolean {
  return typeof window !== "undefined" && windowBreakpoint() === "phone";
}

/**
 * Puts `data-breakpoint` and one `is-<name>` class on the root, so CSS can key
 * off the frame's own idea of width rather than repeating media queries.
 */
export function applyBreakpointClasses(root: HTMLElement, name: BreakpointName): BreakpointName {
  root.dataset.breakpoint = name;
  for (const stop of BREAKPOINTS) {
    root.classList.toggle(`is-${stop.name}`, stop.name === name);
  }
  return name;
}

function region(name: RegionName, html: string | undefined): string {
  if (!html) {
    return `<div class="region region-${name}" data-region="${name}"></div>`;
  }
  return `<div class="region region-${name}" data-region="${name}">${html}</div>`;
}

/** The mount point for a region, for code that fills one in place. */
export function regionElement(name: RegionName, root: ParentNode = document): HTMLElement | null {
  return root.querySelector<HTMLElement>(`[data-region="${name}"]`);
}

/** The frame. Regions come out in the order of `REGIONS`. */
export function renderFrameHtml(regions: RegionHtml, frameClass = ""): string {
  return `
    <div class="desk-stack ${frameClass}" data-app-frame>
    ${REGIONS.map((name) => region(name, regions[name])).join("\n    ")}
    </div>`;
}
