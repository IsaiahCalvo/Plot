import { describe, expect, it } from "vitest";
import { hideCrowdedTags } from "../src/sheet/device-tags.ts";

const box = (left: number, top: number, w = 30, h = 10) => ({ left, top, right: left + w, bottom: top + h });

describe("hideCrowdedTags (screen only)", () => {
  it("hides a tag that would land on one already shown", () => {
    expect(hideCrowdedTags([{ rect: box(0, 0), first: false }, { rect: box(10, 4), first: false }])).toEqual([false, true]);
  });

  it("shows tags that have room, and treats touching tags as crowded", () => {
    expect(hideCrowdedTags([{ rect: box(0, 0), first: false }, { rect: box(40, 0), first: false }])).toEqual([false, false]);
    expect(hideCrowdedTags([{ rect: box(0, 0), first: false }, { rect: box(30, 0), first: false }])).toEqual([false, true]);
  });

  it("keeps the selected Device's tag and hides the neighbour instead", () => {
    expect(hideCrowdedTags([{ rect: box(0, 0), first: false }, { rect: box(10, 4), first: true }])).toEqual([true, false]);
  });

  it("shows everything once zoom spreads a stack apart", () => {
    const stack = Array.from({ length: 12 }, (_, i) => ({ rect: box(i * 0.5, i * 0.5), first: false }));
    expect(hideCrowdedTags(stack).filter(Boolean)).toHaveLength(11);
    const spread = Array.from({ length: 12 }, (_, i) => ({ rect: box(i * 40, i * 20), first: false }));
    expect(hideCrowdedTags(spread).some(Boolean)).toBe(false);
  });
});
