import { describe, expect, it } from "vitest";
import { ADA, DOOR_A1, adaProblem, mountToAff, resolveHeights, type PartSpec, type TypicalSpec } from "../src/document/typical-gen/index.ts";

const ctx = DOOR_A1.context;
const reader = DOOR_A1.parts.find((p) => p.id === "CR")!;

function intercom(heightIn: number, h: number): PartSpec {
  return {
    id: "IC",
    kind: "intercom",
    label: "Intercom",
    productId: "placeholder",
    size: { w: 5, h, d: 1.5 },
    mount: { heightIn, ref: "floor" },
    slot: "wallLatch",
    face: "entry",
    operable: true,
    terminals: [],
  };
}

function withParts(parts: PartSpec[], overrides?: TypicalSpec["overrides"]): TypicalSpec {
  return { ...DOOR_A1, parts, cables: [], overrides };
}

describe("typical heights", () => {
  it("measures each reference the way the mount says", () => {
    expect(mountToAff({ heightIn: 42, ref: "floor" }, ctx)).toBe(42);
    expect(mountToAff({ heightIn: 1, ref: "frameTop" }, ctx)).toBe(97);
    expect(mountToAff({ heightIn: -9, ref: "ceiling" }, ctx)).toBe(129);
    expect(mountToAff({ heightIn: 1, ref: "frameTop" }, { kind: "ceiling", ceilingIn: 108, plenumIn: 20, tileIn: 1, spanIn: 60, caption: "" })).toBeNull();
  });

  it("keeps Schneider's A1 as drawn: reader at 42 in, nothing moved", () => {
    const r = resolveHeights(DOOR_A1);
    expect(r.aff.CR).toBe(42);
    // SE-011 page 81 centres the contact 0.3 in under the head (y 90.22 against 90.0).
    expect(r.aff.DC).toBeCloseTo(95.7, 6);
    expect(r.moves).toEqual([]);
    expect(r.conflicts).toEqual([]);
  });

  it("moves the lower-priority part when a job override drops the reader onto it, and says so", () => {
    const r = resolveHeights(withParts([reader, intercom(30, 6)], { CR: { heightIn: 32, ref: "floor" } }));
    expect(r.aff.CR).toBe(32);
    expect(r.moves).toHaveLength(1);
    const move = r.moves[0]!;
    expect(move.part).toBe("IC");
    expect(move.fromIn).toBe(30);
    // Needs (4.8 + 6) / 2 + 2 = 7.4 in centre to centre; down to 24.5 is closer than up to 39.5.
    expect(move.toIn).toBe(24.5);
    expect(move.because).toContain("Card Reader");
    expect(r.conflicts).toEqual([]);
  });

  it("never moves a part outside the ADA reach range to make room", () => {
    const r = resolveHeights(withParts([reader, intercom(30, 24)], { CR: { heightIn: 30, ref: "floor" } }));
    // Down would be below 15 in; up to 46.5 in is the only legal spot.
    expect(r.moves[0]).toMatchObject({ part: "IC", toIn: 46.5 });
    for (const [id, y] of Object.entries(r.aff)) {
      const part = id === "CR" ? reader : intercom(30, 24);
      expect(y).toBeGreaterThanOrEqual(ADA.reachMinIn);
      expect(y).toBeLessThanOrEqual(ADA.reachMaxIn);
      expect(adaProblem(part, y)).toBeNull();
    }
  });

  it("returns a conflict instead of guessing when no legal spot exists", () => {
    const r = resolveHeights(withParts([reader, intercom(30, 28)], { CR: { heightIn: 30, ref: "floor" } }));
    expect(r.moves).toEqual([]);
    expect(r.conflicts).toHaveLength(1);
    expect(r.conflicts[0]!.part).toBe("IC");
    expect(r.conflicts[0]!.reason).toMatch(/collides with Card Reader/);
  });

  it("flags an override that puts an operable part out of reach", () => {
    const r = resolveHeights(withParts([reader], { CR: { heightIn: 52, ref: "floor" } }));
    expect(r.aff.CR).toBe(52);
    expect(r.conflicts[0]!.reason).toMatch(/outside the 15"–48" reach range/);
  });

  it("applies the 4 in protrusion limit between 27 and 80 in AFF", () => {
    const deep: PartSpec = { ...intercom(60, 6), operable: false, size: { w: 5, h: 6, d: 6 } };
    expect(adaProblem(deep, 60)).toMatch(/sticks out 6"/);
    expect(adaProblem(deep, 84)).toBeNull();
    expect(adaProblem({ ...deep, size: { ...deep.size, d: 4 } }, 60)).toBeNull();
    // A library default that breaks the rule is moved to the nearest legal height and reported.
    const r = resolveHeights(withParts([deep]));
    expect(r.moves[0]).toMatchObject({ part: "IC", toIn: 83 });
  });

  it("keeps the reach range edges inclusive", () => {
    expect(adaProblem(reader, 48)).toBeNull();
    expect(adaProblem(reader, 15)).toBeNull();
    expect(adaProblem(reader, 48.5)).not.toBeNull();
  });
});
