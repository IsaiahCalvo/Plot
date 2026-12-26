import { describe, expect, it } from "vitest";
import type { Underlay } from "../src/document/model.ts";
import { inkShareOf, shownShare } from "../src/sheet/plan-ink-box.ts";

/** KAL-1007: Ctrl+0 inside a Viewport goes by the plan's ink, not by the edges of the page it was drawn on. */
function picture(width: number, height: number, ink: readonly (readonly [number, number, number])[]): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const [x, y, grey] of ink) rgba.fill(grey, (y * width + x) * 4, (y * width + x) * 4 + 3);
  return rgba;
}

describe("a plan's ink", () => {
  it("is the box round what is drawn, margins left out", () => {
    expect(inkShareOf(picture(10, 10, [[2, 3, 0], [6, 7, 120]]), 10, 10)).toEqual({ left: 0.2, top: 0.3, right: 0.7, bottom: 0.8 });
  });

  it("counts a faded hairline but not near-white paper", () => {
    expect(inkShareOf(picture(10, 10, [[5, 5, 240], [0, 0, 252]]), 10, 10)).toEqual({ left: 0.5, top: 0.5, right: 0.6, bottom: 0.6 });
  });

  it("is null on a blank page", () => {
    expect(inkShareOf(picture(8, 8, []), 8, 8)).toBeNull();
  });

  it("looks only at the part a crop leaves on show", () => {
    const rgba = picture(10, 10, [[0, 0, 0], [4, 4, 0], [9, 9, 0]]);
    expect(inkShareOf(rgba, 10, 10, { left: 0.2, top: 0.2, right: 0.8, bottom: 0.8 })).toEqual({ left: 0.4, top: 0.4, right: 0.5, bottom: 0.5 });
  });

  it("takes the whole page when nothing crops it", () => {
    const share = shownShare({ placement: { xIn: 1, yIn: 2, widthIn: 20, heightIn: 10 } } as unknown as Underlay);
    expect(share).toEqual({ left: 0, top: 0, right: 1, bottom: 1 });
  });
});
