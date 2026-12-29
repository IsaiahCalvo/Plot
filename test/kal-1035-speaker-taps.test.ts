import { describe, expect, it } from "vitest";
import { applyRatings, parseRatings } from "../src/document/part-ratings-edit.ts";
import { ratingsRequest, readRatingsAnswer } from "../src/document/part-ratings-ai.ts";
import { knownSheet, withKnown } from "../src/document/part-ratings-known.ts";
import { notKnown, ratingsSummary, tapsText } from "../src/document/part-ratings.ts";
import type { PartSpec } from "../src/document/typical-gen/types.ts";

/** A speaker's watt settings come from its own spec sheet (KAL-1035). */

const horn = (over: Partial<PartSpec> = {}): PartSpec => ({
  id: "HRN", kind: "horn", label: "Horn", productId: "Acme H-20", size: { w: 9, h: 9, d: 9 }, mount: { heightIn: 92, ref: "floor" }, slot: "wall", face: "both", terminals: [{ name: "1", role: "signal" }, { name: "2", role: "signal" }], ...over,
} as PartSpec);

describe("a speaker's own watt settings", () => {
  it("writes the list one way, biggest first, whatever the sheet prints", () => {
    expect(["15, 7.5, 3.8", "3.8 W, 7.5W and 15 W", "4; 2; 1; 1/2; .25", "8 or 16", "8"].map(tapsText)).toEqual(["15, 7.5, 3.8", "15, 7.5, 3.8", null, "16, 8", "8"]);
    expect(["", "lots", "15 W @ 70 V", "0", "5000"].map(tapsText)).toEqual([null, null, null, null, null]);
  });
  it("knows Bogen's horns, and keeps a value the user typed over them", () => {
    const spt = withKnown(horn({ productId: "Bogen SPT15A" })).ratings;
    expect([spt?.taps70, spt?.taps25, knownSheet(horn({ productId: "Bogen SPT15A" }))]).toEqual(["15, 7.5, 3.8, 1.8, 0.9", "15, 7.5, 1.8, 0.94, 0.48", "Bogen SPT15A data sheet 54-7612-05D"]);
    expect(withKnown(horn({ productId: "Bogen SPT15A", ratings: { taps70: "15" } })).ratings?.taps70).toBe("15");
    expect(withKnown(horn({ productId: "Bogen A6T" })).ratings?.taps25).toBeUndefined();
  });
  it("takes, clears, saves and refuses a typed list in plain words", () => {
    const made = applyRatings(horn(), { taps70: "20 W, 10 W, 5 W", taps25: [10, 5] });
    expect(made.ratings).toEqual({ taps70: "20, 10, 5", taps25: "10, 5" });
    expect(applyRatings(made, { taps70: "", taps25: [] }).ratings).toBeUndefined();
    expect(() => applyRatings(horn(), { taps70: "loud" })).toThrow('Watt settings at 70 V: "loud" is not a list of watts. Type each one, like 15, 7.5, 3.8.');
    expect(parseRatings(JSON.parse(JSON.stringify(made.ratings)))).toEqual(made.ratings);
    expect(ratingsSummary(made)).toBe("20, 10, 5 W at 70 V, 10, 5 W at 25 V");
  });
  it("asks the user's own AI for them and reads its answer", () => {
    expect(ratingsRequest(horn())).toContain('- taps70: a speaker\'s watt settings (taps) on a 70 V line, as "15, 7.5, 3.8"');
    const answer = readRatingsAnswer(horn(), '{"product":"Acme H-20","sheet":"H-20 rev B","values":{"taps70":{"value":"20, 10, 5","page":"1"},"taps25":{"value":[10,5],"page":"1"}}}');
    expect(answer.found.map((f) => [f.label, f.words, f.page])).toEqual([["Watt settings at 70 V", "20, 10, 5 W", "1"], ["Watt settings at 25 V", "10, 5 W", "1"]]);
  });
  it("says a tapped speaker's settings are not known, and asks nothing of one with no tap", () => {
    expect(notKnown(horn({ tapWatts: 10 }))).toEqual(["watt settings"]);
    expect(notKnown(horn())).toEqual([]);
    expect(notKnown(horn({ productId: "Bogen SPT15A", tapWatts: 7.5 }))).toEqual([]);
  });
});
