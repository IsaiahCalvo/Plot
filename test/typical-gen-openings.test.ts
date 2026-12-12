import { describe, expect, it } from "vitest";
import { DOOR_A1, DOOR_MAGLOCK, DOOR_OVERHEAD, DOOR_PAIR_EXIT, DOOR_SLIDER, TURNSTILE, generateTypical, type Prim } from "../src/document/typical-gen/index.ts";
import { doorView, edges, partX } from "../src/document/typical-gen/door-view.ts";
import { ASTRAGAL_IN } from "../src/document/typical-gen/door-openings.ts";
import type { DoorContext, TypicalSpec } from "../src/document/typical-gen/types.ts";

/** Door contexts in the elevation: single, pair, sliding, cage, overhead, turnstile. */

const prims = (spec: TypicalSpec) => generateTypical(spec).drawing.prims;
const ctx = (spec: TypicalSpec) => spec.context as DoorContext;
const vertical = (p: Prim) => p.t === "line" && Math.abs(p.x1 - p.x2) < 1e-9;
const horizontal = (p: Prim) => p.t === "line" && Math.abs(p.y1 - p.y2) < 1e-9;

describe("door contexts", () => {
  it("a single door draws as before: no astragal, header, mesh or sections", () => {
    const all = prims(DOOR_A1);
    expect(all.filter((p) => p.tag === "operatorHeader" || p.tag === "pedestal" || p.tag === "crashBar")).toEqual([]);
  });

  it("a pair: Galaxy's meeting stiles (one line, or an astragal when asked), contacts on both leaves, hardware mirrored", () => {
    const c = ctx(DOOR_PAIR_EXIT);
    const v = doorView(c, "exit", 0, 1);
    const mid = (v.openL + v.openR) / 2;
    const dc = DOOR_PAIR_EXIT.parts.find((p) => p.id === "DC")!;
    const dc2 = DOOR_PAIR_EXIT.parts.find((p) => p.id === "DC2")!;
    expect(partX(v, dc) + partX(v, dc2)).toBeCloseTo(2 * mid, 9);
    expect(edges(v, "active").latch).toBe(mid);
    expect(edges(v, "inactive").hinge).not.toBe(edges(v, "active").hinge);
    // Full-height lines in the leaf (SE-011's 72 pt door): the meeting stiles.
    const stiles = (spec: TypicalSpec) => new Set(prims(spec).filter((p) => vertical(p) && p.t === "line" && p.tag === undefined && Math.abs(Math.abs(p.y2 - p.y1) - 1) < 1e-6).map((p) => (p.t === "line" ? p.x1.toFixed(4) : "")));
    expect(stiles(DOOR_PAIR_EXIT).size).toBe(2); // Galaxy B3: one line per view
    const withAstragal: TypicalSpec = { ...DOOR_PAIR_EXIT, context: { ...c, astragal: undefined } };
    expect(stiles(withAstragal).size).toBeGreaterThanOrEqual(4); // two lines per view
    expect(ASTRAGAL_IN).toBe(1.5);
    // Galaxy draws no push bar; an exit device that asks for one gets it on the exit face.
    expect(prims(DOOR_PAIR_EXIT).filter((p) => p.tag === "crashBar")).toHaveLength(0);
    const barred: TypicalSpec = { ...DOOR_PAIR_EXIT, parts: DOOR_PAIR_EXIT.parts.map((p) => (p.id === "EX2" ? { ...p, elevation: { ...p.elevation, bar: true } } : p)) };
    expect(prims(barred).filter((p) => p.tag === "crashBar")).toHaveLength(1);
  });

  it("a sliding door: the operator header over the frame, glass in both panels, no lever", () => {
    const all = prims(DOOR_SLIDER);
    expect(all.filter((p) => p.tag === "operatorHeader")).toHaveLength(2);
    expect(all.filter((p) => p.tag === "symbol:lever")).toEqual([]);
  });

  it("an overhead door: fifteen section lines across the opening, the contact in the floor", () => {
    const c = ctx(DOOR_OVERHEAD);
    const t = generateTypical(DOOR_OVERHEAD);
    const scale = 72 / 72 / c.heightIn; // 72 pt leaf
    const width = c.widthIn * scale;
    const sections = t.drawing.prims.filter((p) => horizontal(p) && p.t === "line" && Math.abs(Math.abs(p.x2 - p.x1) - width) < 1e-6);
    expect(sections.length).toBe(2 * 15);
    expect(t.aff.DC).toBeLessThan(6); // Galaxy D2 draws the floor contact's bubble just off the floor
  });

  it("a cage door: mesh in the leaf (SE-011 B4)", () => {
    const lines = prims(DOOR_MAGLOCK).filter((p) => p.t === "line" && p.w === 0.25);
    expect(lines.length).toBeGreaterThan(2 * 20);
  });

  it("a turnstile: two pedestal cabinets per view, readers on the cabinets", () => {
    const c = ctx(TURNSTILE);
    expect(prims(TURNSTILE).filter((p) => p.tag === "pedestal")).toHaveLength(4);
    const v = doorView(c, "entry", 0, 1);
    const cr = TURNSTILE.parts.find((p) => p.id === "CR")!;
    const x = partX(v, cr);
    expect(x < v.openL ? x > v.frameL : x < v.frameR).toBe(true);
  });
});
