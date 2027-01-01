// KAL-612 fixes 159, item 1: a gap spot in a parking lot counts as no new pole, and its words say so: "on a light pole
// there" (Carteret and Red Bank hang lot cameras on the lot's light poles), never "or a new pole".
import { describe, expect, it } from "vitest";
import { gapSpotWords, newPolesFor, type GapSpot } from "../src/document/camera-gaps.ts";

describe("a parking lot gap spot (fixes 159)", () => {
  it("says the light pole alone and counts no new pole", () => {
    const spot = { at: { xIn: 14, yIn: 10.2 }, aimDeg: 200, mount: { kind: "area", name: "HMA PARKING LOT", fromPlan: "lot" } } as unknown as GapSpot;
    expect(gapSpotWords(spot)).toBe('at "HMA PARKING LOT" (the plan\'s words), on a light pole there, at 14,10.2, aimed 200°');
    expect(gapSpotWords(spot)).not.toContain("new pole");
    expect(newPolesFor([spot], 1)).toBe(0);
  });
});
