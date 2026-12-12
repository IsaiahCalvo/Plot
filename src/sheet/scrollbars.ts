/**
 * Survey's overlay scrollbars, ported for Plot's desk.
 * `docs/research/survey-draw-and-scroll.md` §8 and `design-spec-v2.md` §7.1–§7.2.
 *
 * The bars are a skin over native scrolling, not a reimplementation of it. The
 * desk still scrolls with the wheel, the trackpad, touch and the keyboard; only
 * the painted chrome is replaced. Nothing in the pan or zoom path knows the
 * bars exist — they are derived state, re-read on scroll and on resize.
 */

/**
 * Rayon's ScrollArea, measured live (docs/research/rayon-live-study.md §11):
 * an 8px track with 2px padding holding a 4px pill, an 18px minimum thumb,
 * shown the moment a scroll starts and gone with no fade about 700ms after the
 * last scroll (Radix's 100ms scroll-end debounce plus its 600ms hide delay).
 * Hover tints the whole track; the thumb does not thicken. The CSS twins are
 * the `--scroll-*` tokens in tokens.css, painted by src/styles/scroll.css. Every
 * other scroller in the app gets the same bar from src/shell/scroll-area.ts.
 */
export const RAIL = 8;
export const THUMB_REST = 4;
export const THUMB_HOVER = 4;
export const MIN_THUMB = 18;
export const EDGE_INSET = 2;
export const HOLD_MS = 700;
export const FADE_MS = 0;

export type AxisMetrics = {
  /** Offset of the thumb's near end from the rail's near end, in px. */
  start: number;
  /** Thumb length along the rail, in px. */
  size: number;
  /** How far the thumb can travel, in px. Zero when there is nothing to scroll. */
  travel: number;
  /** The scroll offset at the far end. */
  maxScroll: number;
};

/**
 * The one piece of arithmetic in the whole feature. Pure, so it is tested
 * without a browser.
 *
 * `ratio = viewport / content`, `size = clamp(usableTrack × ratio, 18, usableTrack)`,
 * `travel = max(0, usableTrack − size)`,
 * `start = 2 + travel × (scrollOffset / maxScroll)`, as Radix's ScrollArea does.
 */
export function scrollbarAxis(input: {
  viewportSize: number;
  contentSize: number;
  scrollOffset: number;
  trackSize: number;
  edgeInset?: number;
  minimumThumbSize?: number;
}): AxisMetrics {
  const edgeInset = input.edgeInset ?? EDGE_INSET;
  const minimumThumbSize = input.minimumThumbSize ?? MIN_THUMB;
  const usableTrack = Math.max(0, input.trackSize - edgeInset * 2);
  const maxScroll = Math.max(0, input.contentSize - input.viewportSize);
  if (usableTrack <= 0 || input.contentSize <= 0) {
    return { start: edgeInset, size: 0, travel: 0, maxScroll };
  }
  const ratio = input.viewportSize / input.contentSize;
  const rawSize = usableTrack * ratio;
  const size = Math.min(usableTrack, Math.max(Math.min(minimumThumbSize, usableTrack), rawSize));
  const travel = Math.max(0, usableTrack - size);
  const progress = maxScroll > 0 ? clamp01(input.scrollOffset / maxScroll) : 0;
  return { start: edgeInset + travel * progress, size, travel, maxScroll };
}

/** An axis only gets a bar when there is something to scroll along it. */
export function axisOverflows(viewportSize: number, contentSize: number): boolean {
  return contentSize - viewportSize > 1;
}

/**
 * §7.2's shared corner: each track is shortened by the other bar's 12px so the
 * two thumbs never collide.
 */
export function trackSizes(input: {
  viewportWidth: number;
  viewportHeight: number;
  horizontal: boolean;
  vertical: boolean;
  rail?: number;
}): { horizontal: number; vertical: number } {
  const rail = input.rail ?? RAIL;
  return {
    horizontal: Math.max(0, input.viewportWidth - (input.vertical ? rail : 0)),
    vertical: Math.max(0, input.viewportHeight - (input.horizontal ? rail : 0)),
  };
}

/**
 * Invert the mapping for a thumb drag: moving the thumb `deltaPx` along the
 * rail moves the content `(deltaPx / travel) × maxScroll`.
 */
export function offsetFromThumbDrag(input: {
  grabOffset: number;
  deltaPx: number;
  travel: number;
  maxScroll: number;
}): number {
  if (input.travel <= 0) {
    return input.grabOffset;
  }
  const moved = (input.deltaPx / input.travel) * input.maxScroll;
  return Math.min(input.maxScroll, Math.max(0, input.grabOffset + moved));
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

export type AxisPlan = AxisMetrics & {
  /** False when this axis has nothing to scroll, so its rail is not painted. */
  on: boolean;
  /** Rail length after the shared corner is taken out. */
  track: number;
};

/**
 * Everything both rails should look like, from one set of scroll extents. Pure,
 * so the extents-to-thumb path is tested without a browser.
 */
export function scrollbarPlan(input: {
  viewportWidth: number;
  viewportHeight: number;
  contentWidth: number;
  contentHeight: number;
  scrollLeft: number;
  scrollTop: number;
}): { horizontal: AxisPlan; vertical: AxisPlan } {
  const horizontal = axisOverflows(input.viewportWidth, input.contentWidth);
  const vertical = axisOverflows(input.viewportHeight, input.contentHeight);
  const tracks = trackSizes({
    viewportWidth: input.viewportWidth,
    viewportHeight: input.viewportHeight,
    horizontal,
    vertical,
  });
  return {
    horizontal: {
      on: horizontal,
      track: tracks.horizontal,
      ...scrollbarAxis({
        viewportSize: input.viewportWidth,
        contentSize: input.contentWidth,
        scrollOffset: input.scrollLeft,
        trackSize: tracks.horizontal,
      }),
    },
    vertical: {
      on: vertical,
      track: tracks.vertical,
      ...scrollbarAxis({
        viewportSize: input.viewportHeight,
        contentSize: input.contentHeight,
        scrollOffset: input.scrollTop,
        trackSize: tracks.vertical,
      }),
    },
  };
}

export type Visibility = {
  /** Opacity 1 while true. */
  visible: boolean;
  /** The thumb takes pointer events only while true; it lags `visible`. */
  painted: boolean;
};

/**
 * §7.2's appear-and-fade clock. Visible on every call, faded 700ms after the
 * last one, and only then does the thumb stop taking clicks. Pure apart from
 * the timers, so the timing is tested with fake timers and no DOM.
 */
export function createFadeClock(
  apply: (state: Visibility) => void,
  holdMs: number = HOLD_MS,
  fadeMs: number = FADE_MS,
): { show(): void; cancel(): void } {
  let hold: ReturnType<typeof setTimeout> | null = null;
  let fade: ReturnType<typeof setTimeout> | null = null;
  const clear = (): void => {
    if (hold !== null) {
      clearTimeout(hold);
      hold = null;
    }
    if (fade !== null) {
      clearTimeout(fade);
      fade = null;
    }
  };
  return {
    show(): void {
      clear();
      apply({ visible: true, painted: true });
      hold = setTimeout(() => {
        hold = null;
        if (fadeMs <= 0) {
          apply({ visible: false, painted: false });
          return;
        }
        apply({ visible: false, painted: true });
        fade = setTimeout(() => {
          fade = null;
          apply({ visible: false, painted: false });
        }, fadeMs);
      }, holdMs);
    },
    cancel: clear,
  };
}

export type ScrollbarHandle = {
  /** §7.2 — visible now, faded 700ms after the last call. */
  show(): void;
  /** Re-derive both thumbs from the live scroll extents. */
  refresh(): void;
  /** The scroll Plot is about to make (a refit) is its own: the thumbs follow, the bars stay away. */
  hush(): void;
  destroy(): void;
};

type Axis = "horizontal" | "vertical";

/**
 * Paint two rails over a scroll container. The rails live in `mount`, which must
 * be a positioned element that does *not* scroll, so the bars stay put while the
 * content moves under them.
 */
export function bindScrollbars(input: {
  desk: HTMLElement;
  mount: HTMLElement;
  content?: HTMLElement | null;
}): ScrollbarHandle {
  const { desk, mount } = input;
  mount.replaceChildren();
  mount.dataset.scrollRails = "true";
  const rails = new Map<Axis, { rail: HTMLElement; thumb: HTMLElement; plan: AxisPlan }>();
  for (const axis of ["horizontal", "vertical"] as const) {
    const rail = document.createElement("div");
    rail.className = "scroll-rail";
    rail.dataset.scrollRail = axis;
    const thumb = document.createElement("div");
    thumb.className = "scroll-thumb";
    thumb.dataset.scrollThumb = axis;
    rail.append(thumb);
    mount.append(rail);
    rails.set(axis, { rail, thumb, plan: { on: false, track: 0, start: EDGE_INSET, size: 0, travel: 0, maxScroll: 0 } });
  }

  const refresh = (): void => {
    const plan = scrollbarPlan({
      viewportWidth: desk.clientWidth,
      viewportHeight: desk.clientHeight,
      contentWidth: desk.scrollWidth,
      contentHeight: desk.scrollHeight,
      scrollLeft: desk.scrollLeft,
      scrollTop: desk.scrollTop,
    });
    for (const axis of ["horizontal", "vertical"] as const) {
      const entry = rails.get(axis)!;
      const next = plan[axis];
      entry.plan = next;
      entry.rail.classList.toggle("is-off", !next.on);
      if (!next.on) {
        continue;
      }
      if (axis === "horizontal") {
        entry.rail.style.width = `${next.track}px`;
        entry.thumb.style.left = `${next.start}px`;
        entry.thumb.style.width = `${next.size}px`;
      } else {
        entry.rail.style.height = `${next.track}px`;
        entry.thumb.style.top = `${next.start}px`;
        entry.thumb.style.height = `${next.size}px`;
      }
    }
  };

  const clock = createFadeClock((state) => {
    mount.classList.toggle("is-visible", state.visible);
    mount.classList.toggle("is-painted", state.painted);
  });

  const show = (): void => {
    refresh();
    clock.show();
  };

  // A new desk puts its camera back with a scroll of its own as it is drawn
  // (a Sheet opened, a tool picked, a menu opened). That scroll is not his, so
  // the bars stay away: they used to blink up after every such paint.
  let settling = true;
  let hushed = 0;
  const settle = (): void => {
    const at = ++hushed;
    settling = true;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (at === hushed) settling = false;
    }));
  };
  settle();
  const onScroll = (): void => (settling ? refresh() : show());
  desk.addEventListener("scroll", onScroll, { passive: true });
  // Rayon paints no scrollbar at rest. They show on scroll, wheel, zoom and
  // pan, and when the pointer comes to the edge where their track is; merely
  // entering the canvas (which every repaint looks like) does not show them.
  const nearTrack = (event: PointerEvent): void => {
    const box = desk.getBoundingClientRect();
    if (box.right - event.clientX <= 14 || box.bottom - event.clientY <= 14) {
      show();
    }
  };
  desk.addEventListener("pointermove", nearTrack, { passive: true });
  desk.addEventListener("wheel", onScroll, { passive: true });

  for (const axis of ["horizontal", "vertical"] as const) {
    const entry = rails.get(axis)!;
    entry.thumb.addEventListener("pointerenter", () => entry.thumb.classList.add("is-hover"));
    entry.thumb.addEventListener("pointerleave", () => {
      if (!entry.thumb.classList.contains("is-dragging")) {
        entry.thumb.classList.remove("is-hover");
      }
    });
    entry.thumb.addEventListener("pointerdown", (event) => {
      const from = axis === "horizontal" ? event.clientX : event.clientY;
      const grabOffset = axis === "horizontal" ? desk.scrollLeft : desk.scrollTop;
      const { travel, maxScroll } = entry.plan;
      entry.thumb.classList.add("is-dragging", "is-hover");
      entry.thumb.setPointerCapture?.(event.pointerId);
      // §7.4 — grabbing a thumb is never a pan.
      event.preventDefault();
      event.stopPropagation();
      const move = (next: PointerEvent): void => {
        const deltaPx = (axis === "horizontal" ? next.clientX : next.clientY) - from;
        const offset = offsetFromThumbDrag({ grabOffset, deltaPx, travel, maxScroll });
        if (axis === "horizontal") {
          desk.scrollLeft = offset;
        } else {
          desk.scrollTop = offset;
        }
        show();
      };
      const up = (): void => {
        entry.thumb.classList.remove("is-dragging", "is-hover");
        entry.thumb.removeEventListener("pointermove", move);
        entry.thumb.removeEventListener("pointerup", up);
        entry.thumb.removeEventListener("pointercancel", up);
      };
      entry.thumb.addEventListener("pointermove", move);
      entry.thumb.addEventListener("pointerup", up);
      entry.thumb.addEventListener("pointercancel", up);
    });
  }

  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver === "function") {
    observer = new ResizeObserver(() => refresh());
    observer.observe(desk);
    if (input.content) {
      observer.observe(input.content);
    }
  }

  refresh();

  return {
    show,
    refresh,
    hush: settle,
    destroy(): void {
      desk.removeEventListener("scroll", onScroll);
      desk.removeEventListener("pointermove", nearTrack);
      desk.removeEventListener("wheel", onScroll);
      observer?.disconnect();
      clock.cancel();
      mount.replaceChildren();
    },
  };
}
