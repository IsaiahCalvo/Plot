import { describe, expect, it } from "vitest";
import { gapSpots, newPolesFor, NO_POLE_SHARE } from "../src/document/camera-gaps.ts";
import { upsWords } from "../src/document/enclosure-ups-hint.ts";
import { boundaryLayerKind, closedRings, planBoundary, ringText } from "../src/document/plan-boundary.ts";
import { planPlaces, planWordsInSentence } from "../src/document/plan-places.ts";
import { GEAR } from "../src/document/wall-fields/catalog.ts";
import { makerSize } from "../src/document/wall-fields/enclosure-fit.ts";

/**
 * KAL-612 fixes 81: blind test 5 round 5, job 01, Red Bank Marine Park cameras. Overlap spots that need no new pole come
 * first when they see about as much, and the choices fewest new poles first (item 1); the site's edge off the plan's
 * CAD layers, or one line on what to trace (item 2); maker sizes for the Ditek surge unit and the shelf UPS (item 3);
 * plan words in sentence case in the app's own sentence (item 4).
 */
type P = { xIn: number; yIn: number };
const grid = (x0: number, y0: number, w: number, h: number, step = 0.1): P[] => {
  const out: P[] = [];
  for (let y = y0; y < y0 + h - 1e-9; y += step) for (let x = x0; x < x0 + w - 1e-9; x += step) out.push({ xIn: x, yIn: y });
  return out;
};
const box = (x0: number, y0: number, x1: number, y1: number): P[] => [{ xIn: x0, yIn: y0 }, { xIn: x1, yIn: y0 }, { xIn: x1, yIn: y1 }, { xIn: x0, yIn: y1 }];
// 1 in of plan is 10 ft (perFt 0.1): a 100 ft reach is 10 in.
const dome = { product: "Verkada CD63-E", heightFt: 14, reachFt: 100, sqFtEach: 5000, sweepDeg: 90, onJob: true };
const building = planPlaces([{ text: "MASONRY BUILDING", x0: 37, y0: 10, x1: 38, y1: 12.7 }]);

describe("a spot that needs no new pole comes first when it sees about as much (item 1)", () => {
  it("names the building first when it sees at least three quarters of what the new pole would", () => {
    expect(NO_POLE_SHARE).toBe(0.75);
    // 900 samples out in the open, 810 beside the building.
    const seenOnce = [...grid(10, 10, 3, 3), ...grid(30, 10, 3, 2.7)];
    const plain = gapSpots(seenOnce, 25, 0.1, dome, [], building);
    expect(plain[0]!.mount.kind).toBe("pole");
    const weighed = gapSpots(seenOnce, 25, 0.1, dome, [], building, () => true, 8, NO_POLE_SHARE);
    expect(weighed[0]!.mount).toEqual({ kind: "area", name: "MASONRY BUILDING", fromPlan: "building" });
    expect(weighed[0]!.seesSqFt).toBe(810 * 25);
    // The same two spots, so the same ground is seen.
    expect(weighed.map((one) => one.mount.kind).sort()).toEqual(plain.map((one) => one.mount.kind).sort());
  });

  it("keeps the new pole first when the building's spot sees much less", () => {
    const seenOnce = [...grid(10, 10, 3, 3), ...grid(30, 10, 3, 1.5)];
    const weighed = gapSpots(seenOnce, 25, 0.1, dome, [], building, () => true, 8, NO_POLE_SHARE);
    expect(weighed[0]!.mount.kind).toBe("pole");
    expect(weighed[1]!.mount.kind).toBe("area");
  });

  it("counts the new poles a choice takes, and a camera with no spot as one more", () => {
    const spots = gapSpots([...grid(10, 10, 3, 3), ...grid(30, 10, 3, 2.7)], 25, 0.1, dome, [], building, () => true, 8, NO_POLE_SHARE);
    expect(newPolesFor(spots, 2)).toBe(1);
    expect(newPolesFor(spots, 3)).toBe(2);
    expect(newPolesFor([], 1)).toBe(1);
  });
});

describe("the site's edge off the plan's CAD layers (item 2)", () => {
  it("reads property line, parcel and limit layers, then fences, and nothing else", () => {
    expect(boundaryLayerKind("RB202Base_MPR (2)|parcels")).toBe("line");
    expect(boundaryLayerKind("V-PROP-LINE")).toBe("line");
    expect(boundaryLayerKind("C-PROP")).toBe("line");
    expect(boundaryLayerKind("LIMIT OF WORK")).toBe("line");
    expect(boundaryLayerKind("EX-FENC-L")).toBe("fence");
    expect(boundaryLayerKind("PR-FENCE")).toBe("fence");
    expect(boundaryLayerKind("EX-BLDG-L")).toBeNull();
    expect(boundaryLayerKind("PR-WALK-L")).toBeNull();
    expect(boundaryLayerKind("PR-PLAYGROUND AREA-HATCH")).toBeNull();
  });

  it("joins pieces end to end where two meet, never where a line branches", () => {
    const [a, b, c, d] = box(0, 0, 10, 10);
    expect(closedRings([[a!, b!], [b!, c!], [c!, d!], [d!, a!]])).toHaveLength(1);
    // A third piece at corner b: Plot can't tell which way the edge goes, so no ring.
    expect(closedRings([[a!, b!], [b!, c!], [b!, { xIn: 20, yIn: 0 }], [c!, d!], [d!, a!]])).toHaveLength(0);
  });

  it("offers the smallest closed line that holds every camera, and a line layer before a fence", () => {
    const cams = [{ xIn: 4, yIn: 4 }, { xIn: 6, yIn: 6 }];
    const runs = [
      { layer: "parcels", points: [...box(0, 0, 10, 10), { xIn: 0, yIn: 0 }] },
      { layer: "parcels", points: [...box(-5, -5, 20, 20), { xIn: -5, yIn: -5 }] },
      { layer: "parcels", points: [...box(3, 3, 5, 5), { xIn: 3, yIn: 3 }] },
      { layer: "EX-FENC-L", points: [...box(2, 2, 8, 8), { xIn: 2, yIn: 2 }] },
    ];
    const found = planBoundary(runs, cams)!;
    expect(found.layer).toBe("parcels");
    expect(found.kind).toBe("line");
    expect(found.sqIn).toBe(100);
    expect(ringText(found.ring)).toBe("0,0 10,0 10,10 0,10");
    expect(planBoundary(runs.slice(3), cams)!.kind).toBe("fence");
  });

  it("offers nothing when no one closed line holds every camera, as Red Bank's tax lots", () => {
    const lots = [
      { layer: "parcels", points: [...box(0, 0, 10, 10), { xIn: 0, yIn: 0 }] },
      { layer: "parcels", points: [...box(10, 0, 20, 10), { xIn: 10, yIn: 0 }] },
    ];
    expect(planBoundary(lots, [{ xIn: 5, yIn: 5 }, { xIn: 15, yIn: 5 }])).toBeNull();
    expect(planBoundary(lots, [])).toBeNull();
  });
});

describe("maker sizes for the enclosure's surge units and shelf UPS (item 3)", () => {
  it("gives the Ditek DTK-MRJPOE its spec sheet's size, and LENSUPS1500a the shelf UPS's", () => {
    expect(makerSize("DTK-MRJPOE")).toEqual({ h: 3, w: 1.7, d: 1.2 });
    expect(makerSize("LENSUPS1500a")).toEqual(GEAR.UPSE!.size);
    expect(makerSize("typed part")).toBeNull();
  });
});

describe("plan words in the app's own sentence read in sentence case (item 4)", () => {
  it("lowers plain words and keeps abbreviations and mixed case", () => {
    expect(planWordsInSentence("MASONRY BUILDING")).toBe("the masonry building");
    expect(planWordsInSentence("HMA PARKING LOT")).toBe("the HMA parking lot");
    expect(planWordsInSentence("EXISTING BATH HOUSE")).toBe("the existing bath house");
    expect(planWordsInSentence("THE BOAT HOUSE")).toBe("the boat house");
    expect(planWordsInSentence("Bath House")).toBe("Bath House");
    expect(planWordsInSentence("BLDG 2")).toBe("the BLDG 2");
  });

  it("gives the UPS words G02 and the BOM print", () => {
    // Normal case in the app's own sentence (docs/ui/writing-rules.md, the owner's rules of 2026-10-02; owner OK 2026-12-02).
    expect(upsWords(planWordsInSentence("MASONRY BUILDING"))).toBe("1500 VA UPS, in the masonry building, feeds the enclosure");
  });
});
