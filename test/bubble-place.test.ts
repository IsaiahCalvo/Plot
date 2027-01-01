import { describe, expect, it } from "vitest";
import { BUBBLE_GAP_IN, bubbleLeader, leaderPieces, placeBubbles, type BubbleInput } from "../src/document/bubble-place.ts";
import { applyAction, createProject, type PlotDocument } from "../src/document/index.ts";
import { printedTags, tagDropFor } from "../src/document/print-devices.ts";
import { findSheet } from "../src/document/sheet.ts";
import { parsePlot } from "../src/document/model.ts";
import { glyphReachIn } from "../src/document/glyph-reach.ts";

const D = 0.5;
const R = D / 2;
const dev = (cx: number, cy: number, extra: Partial<BubbleInput> = {}): BubbleInput => ({ cx, cy, w: 0.25, h: 0.25, ...extra });
const centers = (items: readonly BubbleInput[], places: ReturnType<typeof placeBubbles>) =>
  places.map((p, i) => ({ x: items[i]!.cx + p.dx, y: items[i]!.cy + p.dy }));

describe("split bubbles sit the way Schneider sets them", () => {
  it("a lone Device's bubble touches it, above, with no leader", () => {
    const [place] = placeBubbles([dev(5, 5)], D);
    expect(place!.dx).toBeCloseTo(0, 6);
    expect(place!.dy).toBeCloseTo(-(0.125 + R + BUBBLE_GAP_IN), 6);
    expect(place!.leader).toBeUndefined();
  });

  it("a door's four Devices within a foot get four clear bubbles near them, each with a leader when moved", () => {
    const items = [dev(5, 5), dev(5.3, 5.2), dev(4.88, 5.12), dev(4.7, 5.3)];
    const places = placeBubbles(items, D);
    const at = centers(items, places);
    for (let i = 0; i < at.length; i += 1) {
      for (let j = i + 1; j < at.length; j += 1) {
        expect(Math.hypot(at[i]!.x - at[j]!.x, at[i]!.y - at[j]!.y)).toBeGreaterThanOrEqual(D + BUBBLE_GAP_IN - 1e-6);
      }
      // Never more than a couple of bubbles away from its own Device.
      expect(Math.hypot(places[i]!.dx, places[i]!.dy)).toBeLessThan(D * 3);
      // No bubble covers any glyph.
      for (const item of items) {
        const nx = Math.min(Math.max(at[i]!.x, item.cx - 0.125), item.cx + 0.125) - at[i]!.x;
        const ny = Math.min(Math.max(at[i]!.y, item.cy - 0.125), item.cy + 0.125) - at[i]!.y;
        expect(Math.hypot(nx, ny)).toBeGreaterThanOrEqual(R);
      }
    }
    expect(places.some((p) => p.leader)).toBe(true);
  });

  it("two Devices on one spot still get two bubbles, apart", () => {
    const items = [dev(5, 5), dev(5, 5)];
    const at = centers(items, placeBubbles(items, D));
    expect(Math.hypot(at[0]!.x - at[1]!.x, at[0]!.y - at[1]!.y)).toBeGreaterThanOrEqual(D);
  });

  it("sits over a wall rather than flee the building", () => {
    // A corridor wall right above the Device: Schneider lets the bubble cross it.
    const wall = { a: { x: 0, y: 4.8 }, b: { x: 10, y: 4.8 } };
    const [place] = placeBubbles([dev(5, 5)], D, [wall]);
    expect(Math.hypot(place!.dx, place!.dy)).toBeLessThan(D);
  });

  it("stays inside the Viewport at its edge", () => {
    const [place] = placeBubbles([dev(0.3, 0.3)], D, [], { left: 0, top: 0, right: 10, bottom: 10 });
    expect(0.3 + place!.dx - R).toBeGreaterThanOrEqual(0);
    expect(0.3 + place!.dy - R).toBeGreaterThanOrEqual(0);
  });

  it("a dragged bubble stays where he put it, and the rest flow round it", () => {
    const items = [dev(5, 5, { pinned: { dxIn: 0, dyIn: -0.43 } }), dev(5, 5.1)];
    const places = placeBubbles(items, D);
    expect(places[0]).toMatchObject({ dx: 0, dy: -0.43 });
    const at = centers(items, places);
    expect(Math.hypot(at[0]!.x - at[1]!.x, at[0]!.y - at[1]!.y)).toBeGreaterThanOrEqual(D);
  });

  it("the leader runs from the glyph's edge to the ring, touching both", () => {
    const leader = bubbleLeader(0.25, 0.25, 1, 0, R)!;
    expect(leader.x1).toBeCloseTo(0.125, 6);
    expect(leader.x2).toBeCloseTo(1 - R, 6);
    expect(bubbleLeader(0.25, 0.25, 0.125 + R + BUBBLE_GAP_IN, 0, R)).toBeUndefined();
  });

  it("the leader ends on the symbol's printed outline, not on its box", () => {
    // A push button's square fills less than its Device box: the leader reaches in to its ink.
    const edge = (cos: number, sin: number) => glyphReachIn("button", 0.25, 0.25, cos, sin, 0, "line");
    const ink = edge(1, 0)!;
    expect(ink).toBeGreaterThan(0.03);
    expect(ink).toBeLessThan(0.125);
    const leader = bubbleLeader(0.25, 0.25, 1, 0, R, edge)!;
    expect(leader.x1).toBeCloseTo(ink, 6);
    // A bubble set against the ink stays bare.
    expect(bubbleLeader(0.25, 0.25, ink + R + BUBBLE_GAP_IN, 0, R, edge)).toBeUndefined();
    const [place] = placeBubbles([dev(5, 5, { edge, pinned: { dxIn: 1, dyIn: 0 } })], D);
    expect(place!.leader!.x1).toBeCloseTo(ink, 6);
  });
});

describe("a dragged tag is saved on its Device", () => {
  const job = (): PlotDocument => {
    let doc = applyAction({ document: createProject({ name: "Tags" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5, yIn: 5 } });
    return doc;
  };

  it("pins, round-trips through the PLT, and puts back", () => {
    const doc = job();
    const id = doc.devices[0]!.id;
    const pinned = applyAction({ document: doc, action: { type: "setDeviceTag", deviceIds: [id], at: { dxIn: 1, dyIn: -0.5 } } });
    expect(pinned.devices[0]!.tagAt).toEqual({ dxIn: 1, dyIn: -0.5 });
    expect(parsePlot(JSON.stringify(pinned)).devices[0]!.tagAt).toEqual({ dxIn: 1, dyIn: -0.5 });
    const back = applyAction({ document: pinned, action: { type: "setDeviceTag", deviceIds: [id], at: null } });
    expect(back.devices[0]!.tagAt).toBeUndefined();
  });

  it("refuses a tag thrown off the sheet, and drops a bad one on read", () => {
    const doc = job();
    const id = doc.devices[0]!.id;
    expect(() => applyAction({ document: doc, action: { type: "setDeviceTag", deviceIds: [id], at: { dxIn: 40, dyIn: 0 } } })).toThrow(/6 in/);
    const raw = JSON.parse(JSON.stringify(doc));
    raw.devices[0].tagAt = { dxIn: "x", dyIn: 1 };
    expect(parsePlot(JSON.stringify(raw)).devices[0]!.tagAt).toBeUndefined();
  });

  it("a pinned name tag prints where he left it, with a leader", () => {
    const doc = applyAction({ document: job(), action: { type: "setDeviceTag", deviceIds: [job().devices[0]!.id], at: { dxIn: 0, dyIn: 0 } } });
    const device = { ...doc.devices[0]!, tagAt: { dxIn: 1.5, dyIn: 0 } } as Parameters<typeof printedTags>[0][number];
    const [tag] = printedTags([device], 0, 0);
    expect((tag!.box.left + tag!.box.right) / 2).toBeCloseTo(1.5, 6);
    expect(tag!.leader).toBeDefined();
  });
});

describe("leaders in a crowded corner", () => {
  // Twenty Devices from Davion's west offices (B01), as their centers sit round the knot.
  const corner: [number, number][] = [[-0.044, -2.366], [1.308, -2.309], [1.339, -2.016], [1.339, -1.661], [-0.639, -0.511], [1.531, -0.486], [-0.197, -0.225], [-0.783, -0.14], [0.196, 0.225], [2.127, 0.343], [-1.048, 0.582], [-0.488, 0.647], [0.183, 0.759], [0.204, 1.011], [-0.612, 1.372], [-1.014, 1.62], [0.058, 1.661], [1.386, 1.731], [1.252, 1.782], [-1.335, 1.954]];
  it("never cross each other: a crossing costs a short step out, so the leaders untangle", () => {
    const D2 = 0.834;
    const items = corner.map(([x, y]) => dev(10 + x, 10 + y));
    const places = placeBubbles(items, D2);
    const segs = places.flatMap((p, i) => (p.leader ? [{ a: { x: items[i]!.cx + p.leader.x1, y: items[i]!.cy + p.leader.y1 }, b: { x: items[i]!.cx + p.leader.x2, y: items[i]!.cy + p.leader.y2 } }] : []));
    const side = (p: { x: number; y: number }, q: { x: number; y: number }, o: { x: number; y: number }) => Math.sign((q.x - p.x) * (o.y - p.y) - (q.y - p.y) * (o.x - p.x));
    let crossings = 0;
    for (let i = 0; i < segs.length; i += 1) for (let j = i + 1; j < segs.length; j += 1) {
      const s = segs[i]!, t = segs[j]!;
      if (side(s.a, s.b, t.a) * side(s.a, s.b, t.b) < 0 && side(t.a, t.b, s.a) * side(t.a, t.b, s.b) < 0) crossings += 1;
    }
    expect(segs.length).toBeGreaterThan(0);
    expect(crossings).toBe(0);
    // And no bubble wanders off: every one stays within three bubbles of its Device.
    for (const p of places) expect(Math.hypot(p.dx, p.dy)).toBeLessThan(D2 * 3);
  });
});

describe("a leader bends round Plot's own words", () => {
  const hits = (seg: { a: { x: number; y: number }; b: { x: number; y: number } }, box: { left: number; top: number; right: number; bottom: number }) => {
    for (let k = 0; k <= 200; k += 1) {
      const x = seg.a.x + ((seg.b.x - seg.a.x) * k) / 200;
      const y = seg.a.y + ((seg.b.y - seg.a.y) * k) / 200;
      if (x > box.left && x < box.right && y > box.top && y < box.bottom) return true;
    }
    return false;
  };

  it("once, at the words' corner, when the straight line would run through them", () => {
    const words = { left: 4.3, top: 5.1, right: 7, bottom: 5.5, own: true };
    const item = dev(5, 5, { pinned: { dxIn: -1, dyIn: 1 } });
    const [place] = placeBubbles([item], D, [], undefined, [words]);
    const leader = place!.leader!;
    expect(leader.bend).toBeDefined();
    const pieces = leaderPieces(5, 5, leader);
    expect(pieces).toHaveLength(2);
    for (const piece of pieces) expect(hits(piece, words)).toBe(false);
    // It still ends on the ring, aimed at the bubble's center.
    expect(Math.hypot(5 + leader.x2 - 4, 5 + leader.y2 - 6)).toBeCloseTo(R, 3);
  });

  it("stays straight when going round would be a long way about", () => {
    const words = { left: 2, top: 5.3, right: 8, bottom: 5.6, own: true };
    const [place] = placeBubbles([dev(5, 5, { pinned: { dxIn: 0, dyIn: 1.5 } })], D, [], undefined, [words]);
    expect(place!.leader).toBeDefined();
    expect(place!.leader!.bend).toBeUndefined();
  });

  it("never for the architect's words: only Plot's own", () => {
    const words = { left: 4.3, top: 5.1, right: 7, bottom: 5.5 };
    const [place] = placeBubbles([dev(5, 5, { pinned: { dxIn: -1, dyIn: 1 } })], D, [], undefined, [words]);
    expect(place!.leader!.bend).toBeUndefined();
  });
});

describe("a tag let go near its symbol settles against it (Isaiah, 2026-11-03)", () => {
  const job = (tagStyle: "name" | "bubble"): PlotDocument => {
    let doc = applyAction({ document: createProject({ name: "Tags" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5, yIn: 5 } });
    return { ...doc, tagStyle };
  };

  it("a bubble just off its symbol goes back against it, with no leader", () => {
    const doc = job("bubble");
    const sheet = findSheet(doc, "B1")!;
    const id = doc.devices[0]!.id;
    const far = tagDropFor(doc, sheet, id, { dxIn: 3, dyIn: 0 })!;
    expect(far.at).toEqual({ dxIn: 3, dyIn: 0 });
    expect(far.leader).toBeDefined();
    // Inside half a bubble width of the symbol's edge.
    const near = tagDropFor(doc, sheet, id, { dxIn: 0.72, dyIn: 0.08 })!;
    expect(near.leader).toBeUndefined();
    // Along the same heading it was let go on.
    expect(near.at.dyIn / near.at.dxIn).toBeCloseTo(0.08 / 0.72, 2);
    expect(Math.hypot(near.at.dxIn, near.at.dyIn)).toBeLessThan(0.72);
    // A whole bubble width was too wide a pull: no hand-set bubble could stand near its symbol (look pass 5).
    const off = tagDropFor(doc, sheet, id, { dxIn: 1.1, dyIn: 0 })!;
    expect(off.at).toEqual({ dxIn: 1.1, dyIn: 0 });
    expect(off.leader).toBeDefined();
  });

  it("a name tag just off its symbol goes back against its nearest side", () => {
    const doc = job("name");
    const sheet = findSheet(doc, "B1")!;
    const id = doc.devices[0]!.id;
    const near = tagDropFor(doc, sheet, id, { dxIn: 0.05, dyIn: 0.45 })!;
    expect(near.leader).toBeUndefined();
    // Along the heading it was let go on, as a bubble is, and nearer than it was let go.
    expect(near.at.dxIn / near.at.dyIn).toBeCloseTo(0.05 / 0.45, 1);
    expect(near.at.dyIn).toBeLessThan(0.45);
    expect(near.at.dyIn).toBeGreaterThan(0);
    // Crossing a corner's diagonal never makes it leap: a hair either side lands a hair apart.
    const a = tagDropFor(doc, sheet, id, { dxIn: 0.5, dyIn: 0.3 })!.at;
    const steps = [0.29, 0.3, 0.31, 0.32, 0.33, 0.34, 0.35, 0.36].map((dyIn) => tagDropFor(doc, sheet, id, { dxIn: 0.5 - (dyIn - 0.3), dyIn })!.at);
    let last = a;
    for (const next of steps) {
      expect(Math.hypot(next.dxIn - last.dxIn, next.dyIn - last.dyIn)).toBeLessThan(0.08);
      last = next;
    }
    const far = tagDropFor(doc, sheet, id, { dxIn: 0, dyIn: 2 })!;
    expect(far.at).toEqual({ dxIn: 0, dyIn: 2 });
    expect(far.leader).toBeDefined();
  });
});
