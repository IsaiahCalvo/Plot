import { describe, expect, it } from "vitest";
import { gapSpotOn, gapSpots, gapSpotWords, needsNoPole, noPoleSetHolds, noPoleSpots } from "../src/document/camera-gaps.ts";
import { planBoundary, planEdge } from "../src/document/plan-boundary.ts";
import { joinLots, planLots } from "../src/document/plan-lots.ts";
import { planPlaceKind, planPlaces } from "../src/document/plan-places.ts";

/**
 * KAL-612 fixes 83: blind test 5 round 6, job 01, Red Bank Marine Park cameras. Domes on the light poles the plan marks
 * ("LP"), and a set of domes that needs no new pole as a choice of its own (item 1); lots that touch joined into one
 * site edge (item 2); spots past the count that need no new pole, named so a dropped spot says why (item 3).
 */
type P = { xIn: number; yIn: number };
const pt = (xIn: number, yIn: number): P => ({ xIn, yIn });
const ring = (x0: number, y0: number, x1: number, y1: number): P[] => [pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1), pt(x0, y0)];
const grid = (x0: number, y0: number, w: number, h: number, step = 0.1): P[] => {
  const out: P[] = [];
  for (let y = y0; y < y0 + h - 1e-9; y += step) for (let x = x0; x < x0 + w - 1e-9; x += step) out.push(pt(x, y));
  return out;
};
// 1 in of plan is 10 ft (perFt 0.1): a 100 ft reach is 10 in.
const dome = { product: "Verkada CD63-E", heightFt: 14, reachFt: 100, sqFtEach: 5000, sweepDeg: 90, onJob: true };

describe("lots that touch, joined into one site edge (item 2)", () => {
  it("joins two lots that share an edge into one outline round every camera", () => {
    const lots = [ring(0, 0, 10, 10), ring(10, 0, 20, 10)];
    expect(planLots(lots)).toHaveLength(2);
    const joined = joinLots(lots, [pt(5, 5), pt(15, 5)])!;
    expect(joined.lots).toBe(2);
    expect(joined.ring).not.toBeNull();
    const xs = joined.ring!.map((p) => p.xIn);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([0, 20]);
  });

  it("cuts lot lines where they meet in a T, and drops a line that runs off the plan", () => {
    // One long line under two lots, as CAD draws a street line, and a lot line that leads nowhere.
    const runs = [[pt(0, 10), pt(20, 10)], [pt(0, 10), pt(0, 0), pt(10, 0), pt(10, 10)], [pt(10, 0), pt(20, 0), pt(20, 10)], [pt(20, 0), pt(30, -5)]];
    expect(planLots(runs)).toHaveLength(2);
    expect(joinLots(runs, [pt(5, 5), pt(15, 5)])!.ring).not.toBeNull();
  });

  it("offers nothing when the lots stand apart or meet at a corner only, and says how many lots", () => {
    expect(joinLots([ring(0, 0, 10, 10), ring(12, 0, 22, 10)], [pt(5, 5), pt(17, 5)])).toEqual({ ring: null, lots: 2, why: "apart" });
    expect(joinLots([ring(0, 0, 10, 10), ring(10, 10, 20, 20)], [pt(5, 5), pt(15, 15)])).toEqual({ ring: null, lots: 2, why: "apart" });
    expect(joinLots([ring(0, 0, 10, 10)], [pt(5, 5), pt(40, 40)])).toEqual({ ring: null, lots: 1, why: "noLot" });
    expect(joinLots([ring(0, 0, 10, 10)], [])).toBeNull();
  });

  it("keeps a lot the joined lots wrap inside the outline", () => {
    // A U of three lots round a lot with no camera, closed by a fourth: the outline is the outer edge.
    const runs = [ring(0, 0, 30, 10), ring(0, 10, 10, 20), ring(10, 10, 20, 20), ring(20, 10, 30, 20), ring(0, 20, 30, 30)];
    const cams = [pt(5, 5), pt(5, 15), pt(25, 15), pt(15, 25)];
    const joined = joinLots(runs, cams)!;
    expect(joined.lots).toBe(4);
    const xs = joined.ring!.map((p) => p.xIn);
    const ys = joined.ring!.map((p) => p.yIn);
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([0, 30, 0, 30]);
  });

  it("offers joined lots with --area plan, and keeps planBoundary to one closed line", () => {
    const runs = [{ layer: "RB202Base_MPR (2)|parcels", points: ring(0, 0, 10, 10) }, { layer: "RB202Base_MPR (2)|parcels", points: ring(10, 0, 20, 10) }];
    const cams = [pt(5, 5), pt(15, 5)];
    const { found, apart } = planEdge(runs, cams);
    expect(found).toMatchObject({ layer: "RB202Base_MPR (2)|parcels", kind: "line", lots: 2, sqIn: 200 });
    expect(apart).toBeNull();
    expect(planBoundary(runs, cams)).toBeNull();
    const far = [{ layer: "parcels", points: ring(0, 0, 10, 10) }, { layer: "parcels", points: ring(12, 0, 22, 10) }];
    expect(planEdge(far, [pt(5, 5), pt(17, 5)])).toEqual({ found: null, apart: { layer: "parcels", lots: 2 } });
  });

  it("cuts a joined outline's curves to a readable line", () => {
    // A lot with a round end drawn in 200 short lines, beside a square lot.
    const arc = Array.from({ length: 201 }, (_, i) => pt(10 + 5 * Math.sin((Math.PI * i) / 200), 5 - 5 * Math.cos((Math.PI * i) / 200)));
    const runs = [{ layer: "parcels", points: [pt(10, 10), pt(0, 10), pt(0, 0), pt(10, 0)] }, { layer: "parcels", points: [pt(10, 0), pt(10, 10)] }, { layer: "parcels", points: arc }];
    const found = planEdge(runs, [pt(5, 5), pt(12, 5)]).found!;
    expect(found.lots).toBe(2);
    expect(found.ring.length).toBeLessThan(30);
  });
});

describe("domes on the light poles the plan marks (item 1)", () => {
  it("reads LP, LP BASE and light pole words as light poles, not bollards, spotlights, flag poles or grades", () => {
    for (const text of ["LP", "LP BASE", "EX LIGHT POLE", "Light Pole (TYP.)", "PROP. LP"]) expect(planPlaceKind(text)).toBe("pole");
    for (const text of ["LP BOLLARD", "SPOTLIGHT", "FLAG POLE", "LP 12.35", "CAMERA POLE"]) expect(planPlaceKind(text)).not.toBe("pole");
    const words = [{ text: "LP", x0: 1, y0: 1, x1: 1.2, y1: 1.1 }, { text: "MASONRY BUILDING", x0: 5, y0: 5, x1: 6, y1: 5.2 }];
    expect(planPlaces(words).map((one) => one.fromPlan)).toEqual(["building"]);
    expect(planPlaces(words, ["building", "lot", "pole"]).map((one) => one.fromPlan)).toEqual(["pole", "building"]);
  });

  it("hangs a gap's dome on a light pole in reach, and says so", () => {
    const pole = planPlaces([{ text: "LP", x0: 14, y0: 11, x1: 14.2, y1: 11.1 }], ["pole"]);
    const [spot] = gapSpots(grid(10, 10, 3, 3), 25, 0.1, dome, [], pole);
    expect(spot!.mount).toEqual({ kind: "area", name: "LP", fromPlan: "pole" });
    expect(needsNoPole(spot!)).toBe(true);
    expect(gapSpotOn(spot!)).toBe('the light pole marked "LP"');
    expect(gapSpotWords(spot!)).toMatch(/^on the light pole the plan marks "LP" at /);
  });

  it("finds only spots that need no new pole, passing by ground no pole or building reaches", () => {
    const pole = planPlaces([{ text: "LP", x0: 14, y0: 11, x1: 14.2, y1: 11.1 }], ["pole"]);
    // One patch beside the light pole, a bigger one far out in the open.
    const seenOnce = [...grid(10, 10, 3, 3), ...grid(60, 10, 4, 4)];
    const bare = noPoleSpots(seenOnce, 25, 0.1, dome, [], pole, () => true, 2);
    expect(bare).toHaveLength(1);
    expect(bare[0]!.mount.fromPlan).toBe("pole");
    const withPoles = gapSpots(seenOnce, 25, 0.1, dome, [], pole, () => true, 2);
    expect(withPoles.map((one) => one.mount.kind).sort()).toEqual(["area", "pole"]);
    // Offered as a choice only when it names every camera and sees about as much.
    expect(noPoleSetHolds(bare, withPoles, 2)).toBe(false);
    expect(noPoleSetHolds(bare, withPoles.slice(0, 1), 1)).toBe(bare[0]!.seesSqFt >= 0.75 * withPoles[0]!.seesSqFt);
    expect(noPoleSetHolds(withPoles, withPoles, 2)).toBe(false);
  });
});
