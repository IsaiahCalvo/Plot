import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EDGE_INSET,
  FADE_MS,
  HOLD_MS,
  MIN_THUMB,
  RAIL,
  axisOverflows,
  createFadeClock,
  offsetFromThumbDrag,
  scrollbarAxis,
  scrollbarPlan,
  trackSizes,
  type Visibility,
} from "../src/sheet/scrollbars.ts";

describe("thumb math — spec §7.2", () => {
  it("sizes the thumb by the ratio of viewport to content", () => {
    const axis = scrollbarAxis({ viewportSize: 900, contentSize: 1800, scrollOffset: 0, trackSize: 900 });
    // Rayon: ratio 0.5 of the 900 - 2 x 2 = 896px usable track.
    expect(axis.size).toBe(448);
    expect(axis.maxScroll).toBe(900);
    expect(axis.travel).toBe(896 - 448);
  });

  it("starts the thumb 2px in from the near end", () => {
    const axis = scrollbarAxis({ viewportSize: 400, contentSize: 1200, scrollOffset: 0, trackSize: 400 });
    expect(axis.start).toBe(EDGE_INSET);
  });

  it("puts the thumb's far end 2px in from the far end at full scroll", () => {
    const track = 400;
    const axis = scrollbarAxis({ viewportSize: 400, contentSize: 1200, scrollOffset: 800, trackSize: track });
    expect(axis.start + axis.size).toBeCloseTo(track - EDGE_INSET, 6);
  });

  it("holds the 18px floor on a very long document", () => {
    const axis = scrollbarAxis({ viewportSize: 900, contentSize: 900_000, scrollOffset: 0, trackSize: 900 });
    expect(axis.size).toBe(MIN_THUMB);
    expect(axis.travel).toBe(896 - MIN_THUMB);
  });

  it("never lets the thumb outgrow the usable track", () => {
    const axis = scrollbarAxis({ viewportSize: 900, contentSize: 901, scrollOffset: 0, trackSize: 900 });
    expect(axis.size).toBeLessThanOrEqual(896);
  });

  it("collapses to nothing when the rail is shorter than its two insets", () => {
    const axis = scrollbarAxis({ viewportSize: 100, contentSize: 400, scrollOffset: 0, trackSize: 4 });
    expect(axis.size).toBe(0);
    expect(axis.travel).toBe(0);
  });

  it("clamps a scroll offset past the end", () => {
    const axis = scrollbarAxis({ viewportSize: 400, contentSize: 1200, scrollOffset: 5000, trackSize: 400 });
    expect(axis.start + axis.size).toBeLessThanOrEqual(400 - EDGE_INSET + 1e-9);
  });
});

describe("thumb size tracks zoom", () => {
  const paper = 36 * 96; // an Arch D sheet, 36in at 96px per inch
  const viewport = 1000;
  const thumbAt = (zoom: number): number =>
    scrollbarAxis({
      viewportSize: viewport,
      contentSize: paper * zoom + 96 * 2,
      scrollOffset: 0,
      trackSize: viewport,
    }).size;

  it("shrinks as the sheet grows under zoom", () => {
    const atFit = thumbAt(0.25);
    const at100 = thumbAt(1);
    const at400 = thumbAt(4);
    expect(atFit).toBeGreaterThan(at100);
    expect(at100).toBeGreaterThan(at400);
    expect(at400).toBeGreaterThanOrEqual(MIN_THUMB);
  });
});

describe("overflow and the shared corner", () => {
  it("asks for a bar only when there is travel", () => {
    expect(axisOverflows(900, 900)).toBe(false);
    expect(axisOverflows(900, 901)).toBe(false);
    expect(axisOverflows(900, 1200)).toBe(true);
  });

  it("shortens each track by the other bar's rail", () => {
    const both = trackSizes({ viewportWidth: 1000, viewportHeight: 800, horizontal: true, vertical: true });
    expect(both.horizontal).toBe(1000 - RAIL);
    expect(both.vertical).toBe(800 - RAIL);
  });

  it("leaves a lone bar the full length", () => {
    const one = trackSizes({ viewportWidth: 1000, viewportHeight: 800, horizontal: true, vertical: false });
    expect(one.horizontal).toBe(1000);
  });
});

describe("dragging a thumb inverts the mapping", () => {
  it("moves the content in proportion to the thumb", () => {
    const axis = scrollbarAxis({ viewportSize: 400, contentSize: 1200, scrollOffset: 0, trackSize: 400 });
    const half = offsetFromThumbDrag({
      grabOffset: 0,
      deltaPx: axis.travel / 2,
      travel: axis.travel,
      maxScroll: axis.maxScroll,
    });
    expect(half).toBeCloseTo(axis.maxScroll / 2, 6);
  });

  it("clamps at both ends", () => {
    const args = { travel: 100, maxScroll: 800 };
    expect(offsetFromThumbDrag({ ...args, grabOffset: 0, deltaPx: -500 })).toBe(0);
    expect(offsetFromThumbDrag({ ...args, grabOffset: 400, deltaPx: 500 })).toBe(800);
  });

  it("does nothing when there is no travel", () => {
    expect(offsetFromThumbDrag({ grabOffset: 12, deltaPx: 400, travel: 0, maxScroll: 0 })).toBe(12);
  });
});

describe("both rails from one set of extents", () => {
  const deskAt = (zoom: number) =>
    scrollbarPlan({
      viewportWidth: 1000,
      viewportHeight: 800,
      contentWidth: 36 * 96 * zoom + 200,
      contentHeight: 24 * 96 * zoom + 200,
      scrollLeft: 0,
      scrollTop: 0,
    });

  it("paints a rail on each axis that overflows", () => {
    const plan = deskAt(1);
    expect(plan.horizontal.on).toBe(true);
    expect(plan.vertical.on).toBe(true);
  });

  it("takes the shared corner out of both tracks when both bars are on", () => {
    const plan = deskAt(1);
    expect(plan.horizontal.track).toBe(1000 - RAIL);
    expect(plan.vertical.track).toBe(800 - RAIL);
  });

  it("turns an axis off when the sheet plus margin fits", () => {
    const plan = scrollbarPlan({
      viewportWidth: 4000,
      viewportHeight: 800,
      contentWidth: 36 * 96 * 0.2 + 200,
      contentHeight: 24 * 96 * 2,
      scrollLeft: 0,
      scrollTop: 0,
    });
    expect(plan.horizontal.on).toBe(false);
    expect(plan.vertical.on).toBe(true);
    // A lone vertical bar keeps its full track.
    expect(plan.vertical.track).toBe(800);
  });

  it("keeps every thumb inside its rail at every zoom on the ladder", () => {
    for (const zoom of [0.04, 0.25, 0.5, 1, 2, 4, 8]) {
      const plan = deskAt(zoom);
      for (const axis of [plan.horizontal, plan.vertical]) {
        if (!axis.on) {
          continue;
        }
        expect(axis.start).toBeGreaterThanOrEqual(EDGE_INSET);
        expect(axis.start + axis.size).toBeLessThanOrEqual(axis.track - EDGE_INSET + 1e-9);
        expect(axis.size).toBeGreaterThanOrEqual(Math.min(MIN_THUMB, axis.track - EDGE_INSET * 2));
      }
    }
  });

  it("shrinks the thumb as zoom grows", () => {
    expect(deskAt(0.25).horizontal.size).toBeGreaterThan(deskAt(1).horizontal.size);
    expect(deskAt(1).horizontal.size).toBeGreaterThan(deskAt(4).horizontal.size);
  });
});

describe("visibility timing \u2014 Rayon hides 700ms after the last scroll, with no fade", () => {
  let seen: Visibility[];
  let clock: { show(): void; cancel(): void };

  beforeEach(() => {
    vi.useFakeTimers();
    seen = [];
    clock = createFadeClock((state) => seen.push(state));
  });

  afterEach(() => {
    clock.cancel();
    vi.useRealTimers();
  });

  const last = (): Visibility => seen[seen.length - 1]!;

  it("is visible and clickable the moment it is asked for", () => {
    clock.show();
    expect(last()).toEqual({ visible: true, painted: true });
  });

  it("stays visible for the whole 700ms hold", () => {
    clock.show();
    vi.advanceTimersByTime(HOLD_MS - 1);
    expect(last().visible).toBe(true);
    vi.advanceTimersByTime(1);
    expect(last().visible).toBe(false);
  });

  it("hides and stops taking clicks in the same moment, as Rayon does", () => {
    expect(FADE_MS).toBe(0);
    clock.show();
    vi.advanceTimersByTime(HOLD_MS);
    expect(last()).toEqual({ visible: false, painted: false });
  });

  it("still fades first when a caller asks for a fade", () => {
    const faded: Visibility[] = [];
    const slow = createFadeClock((state) => faded.push(state), 100, 50);
    slow.show();
    vi.advanceTimersByTime(100);
    expect(faded[faded.length - 1]).toEqual({ visible: false, painted: true });
    vi.advanceTimersByTime(50);
    expect(faded[faded.length - 1]).toEqual({ visible: false, painted: false });
    slow.cancel();
  });

  it("re-arms the hold on every call, so scrolling keeps the bars up", () => {
    clock.show();
    vi.advanceTimersByTime(600);
    clock.show();
    vi.advanceTimersByTime(600);
    expect(last().visible).toBe(true);
    vi.advanceTimersByTime(HOLD_MS);
    expect(last().visible).toBe(false);
  });

  it("comes straight back when scrolled again after hiding", () => {
    clock.show();
    vi.advanceTimersByTime(HOLD_MS + 100);
    expect(last().visible).toBe(false);
    clock.show();
    expect(last()).toEqual({ visible: true, painted: true });
  });
});
