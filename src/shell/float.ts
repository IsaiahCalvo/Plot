import { autoUpdate, computePosition, flip, offset, shift, size, type Placement, type VirtualElement } from "@floating-ui/dom";

/**
 * Where a menu, card or tooltip floats, worked out by Floating UI (MIT), the
 * engine Radix and most design systems put their popovers on. Plot used to do
 * this sum by hand in six places, each clamping a little differently. Floating
 * UI owns the edge cases: it flips to the side with room, slides along the
 * edge instead of covering the anchor, caps a menu's height to the room it has
 * (the menu then scrolls), keeps clear of the phone's bottom bar, and follows
 * its anchor when the page scrolls or the window resizes.
 */

export type FloatAnchor = Element | { readonly x: number; readonly y: number };

export type FloatOptions = {
  /** Side and alignment against the anchor. A point anchor reads best as `bottom-start`. */
  readonly placement?: Placement;
  /** Gap between anchor and surface, px. */
  readonly gap?: number;
  /** Nudge along the anchor's edge, px (a submenu lines its first row up with its row). */
  readonly slide?: number;
  /** Least room kept to the window's edge, px. */
  readonly margin?: number;
  /** Cap the height to the room on the chosen side, so a long menu scrolls. */
  readonly fitHeight?: boolean;
  /** A canvas menu may need to clear the selected mark after Floating UI has fit it to the window. */
  readonly clearSelection?: (menu: HTMLElement, x: number, y: number) => void;
  /** Smallest height a capped menu keeps before it flips. */
  readonly minHeight?: number;
  /**
   * The room the surface may use, in window pixels, when it is less than the
   * window (the canvas beside the properties panel). A surface given a room
   * ignores the clipping of the panel it sits in: it floats over it, fixed.
   */
  readonly room?: () => { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
};

/** A point as the zero-size box Floating UI measures from. */
function pointAnchor(at: { readonly x: number; readonly y: number }): VirtualElement {
  return {
    getBoundingClientRect: () => ({ x: at.x, y: at.y, left: at.x, top: at.y, right: at.x, bottom: at.y, width: 0, height: 0 }),
  };
}

/** How much of the window's foot the phone's bottom bar covers, so nothing floats under it. */
export function phoneBarInset(): number {
  if (typeof document === "undefined") return 0;
  const bar = document.querySelector<HTMLElement>(".region-phone");
  if (!bar || bar.getClientRects().length === 0) return 0;
  return Math.max(0, window.innerHeight - bar.getBoundingClientRect().top);
}

function middleware(options: FloatOptions, point = false) {
  const margin = options.margin ?? 8;
  const padding = { top: margin, left: margin, right: margin, bottom: margin + phoneBarInset() };
  const room = options.room?.();
  const bounds = room ? { padding, rootBoundary: room, boundary: document.documentElement } : { padding };
  return [
    offset({ mainAxis: options.gap ?? 0, crossAxis: options.slide ?? 0 }),
    flip({ ...bounds, crossAxis: true }),
    // Fit the height to the room on the chosen side before shift runs: shift slides along both axes, so a
    // menu taller than the room above its button (the Snap menu at 1024 x 768) slid down over the button.
    ...(options.fitHeight
      ? [
          size({
            ...bounds,
            apply({ availableHeight, elements }) {
              // A menu at the pointer, or beside its row, may cover its anchor, as a desktop's right-click menu
              // does: it takes the whole window's height and shift slides it up into view. Capped to the room
              // under the click, a 20-row menu opened low on a 900 px window showed half its rows and looked
              // cut off by the window's edge (hard walk 2026-11-10).
              const tall = (room ? room.height : window.innerHeight) - padding.top - padding.bottom;
              const fit = point || /^(left|right)/.test(options.placement ?? "") ? tall : availableHeight;
              elements.floating.style.maxHeight = `${Math.max(options.minHeight ?? 120, Math.floor(fit))}px`;
            },
          }),
        ]
      : []),
    shift({ ...bounds, crossAxis: true }),
  ];
}

/** Place once, now. Resolves when the surface has its final spot. */
export async function placeFloating(floating: HTMLElement, anchor: FloatAnchor, options: FloatOptions = {}): Promise<void> {
  const reference = anchor instanceof Element ? anchor : pointAnchor(anchor);
  floating.style.position = "fixed";
  floating.style.right = "auto";
  floating.style.bottom = "auto";
  floating.dataset.float = "";
  const at = await computePosition(reference, floating, {
    strategy: "fixed",
    placement: options.placement ?? "bottom-start",
    middleware: middleware(options, !(anchor instanceof Element)),
  });
  floating.style.left = `${Math.round(at.x)}px`;
  floating.style.top = `${Math.round(at.y)}px`;
  floating.dataset.side = at.placement.split("-")[0];
  options.clearSelection?.(floating, at.x, at.y);
}

/**
 * Place now and keep it placed while it is on the page: on scroll, resize and
 * when the surface itself changes size. Stops by itself once the surface is
 * removed; the returned function stops it sooner.
 */
export function floatBeside(floating: HTMLElement, anchor: FloatAnchor, options: FloatOptions = {}): () => void {
  const reference = anchor instanceof Element ? anchor : pointAnchor(anchor);
  // A first guess in the same task, so the surface never paints at 0,0.
  const box = reference.getBoundingClientRect();
  floating.style.position = "fixed";
  floating.dataset.float = "";
  floating.style.left = `${Math.round(box.left)}px`;
  floating.style.top = `${Math.round(box.bottom)}px`;
  // The height too: a caller scrolls its list to the picked row in this same task, and a menu still at
  // its full length has nothing to scroll (a 49-Page list opened on A01 with S05 open, KAL-973).
  if (options.fitHeight) floating.style.maxHeight = `${window.innerHeight - 2 * (options.margin ?? 8)}px`;
  let stop = (): void => {};
  stop = autoUpdate(reference, floating, () => {
    if (!floating.isConnected || (anchor instanceof Element && !anchor.isConnected)) {
      stop();
      return;
    }
    void placeFloating(floating, anchor, options);
  });
  return () => stop();
}
