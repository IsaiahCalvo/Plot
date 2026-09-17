/**
 * The application frame. Five regions plus the desk, per
 * `docs/ui/design-spec-v2.md` §2.1: a 44px title bar, a 48px tool bar, then a
 * row of left rail / desk / right rail, then a 28px status strip.
 *
 * Right now each region is `display: contents`, so the flattened child order of
 * `.desk-stack` is byte-identical to what version 1 emitted and the visuals do
 * not move. W1 turns them into the real fixed frame in `chrome.css` and fills
 * them from `src/shell/`, without editing `main.ts` or `desk.ts`.
 */

export const REGIONS = ["title-bar", "tool-bar", "left-rail", "desk", "right-rail", "status-strip"] as const;

export type RegionName = (typeof REGIONS)[number];

export type RegionHtml = Partial<Record<RegionName, string>>;

/**
 * Every surface that is chrome, not paper. A press on one of these is not a
 * press on the desk: the desk treats a stray press as a click on the paper,
 * clears the selection and repaints, and a press that straddles a repaint fires
 * no `click` at all. `main.ts` and `desk.ts` both bail on this list.
 */
export const CHROME_SURFACES =
  ".title-bar, .tool-bar, .rail, .status-strip, .phone-bottom, .phone-drawer, .popover, .flyout, .dialog, .toast";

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

/**
 * Puts `data-breakpoint` and one `is-<name>` class on the root, so CSS can key
 * off the frame's own idea of width rather than repeating media queries.
 */
export function applyBreakpointClasses(root: HTMLElement, width: number): BreakpointName {
  const name = breakpointFor(width);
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

/**
 * The frame. Regions come out in the order of `REGIONS`, so while they are
 * `display: contents` the flattened child order is the same one version 1 had:
 * chrome, desk, tabs.
 */
export function renderFrameHtml(regions: RegionHtml): string {
  return `
    <div class="desk-stack" data-app-frame>
    ${REGIONS.map((name) => region(name, regions[name])).join("\n    ")}
    </div>`;
}
