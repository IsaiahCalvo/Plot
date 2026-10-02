import { describe, expect, it } from "vitest";
import { DOOR_MAGLOCK, findCollisions, generateTypical, type Prim, type TypicalSpec } from "../src/document/typical-gen/index.ts";
import { findCrossings, segmentEntersBox } from "../src/document/typical-gen/check.ts";
import { homePartIds } from "../src/document/typical-gen/home-part.ts";
import { keyNumbers } from "../src/document/typical-gen/parts.ts";
import { wiringDiagram } from "../src/document/typical-gen/wiring.ts";
import { textWidth } from "../src/document/typical-gen/geometry.ts";
import { checkTypicalSpec } from "../src/agent/check.ts";
import type { PartSpec } from "../src/document/typical-gen/types.ts";

/** A door typical's head-end lock power supply: a box at the top of L4 (Isaiah, 2026-10-02). */

const PT = 1 / 72;
const SUPPLY: PartSpec = {
  id: "PS",
  kind: "powerSupply",
  label: "Lock Power Supply",
  productId: "Altronix, AL600ULACM",
  size: { w: 12.25, h: 15.5, d: 4.5 },
  mount: { heightIn: 60, ref: "floor" },
  slot: "backboard",
  face: "exit",
  role: "remote",
  terminals: [
    { name: "OUTPUT 1 NC", role: "source+" },
    { name: "OUTPUT 1 COM", role: "source-" },
  ],
};
const HOME = { homeTerminals: { Red: "OUTPUT 1 NC", Black: "OUTPUT 1 COM" }, homeRatings: { Red: { port: "ACM8 Output 1", mA: 3500 } } };

function withSupply(explicit: boolean): TypicalSpec {
  return {
    ...DOOR_MAGLOCK,
    parts: [...DOOR_MAGLOCK.parts, SUPPLY],
    cables: DOOR_MAGLOCK.cables.map((c) => (c.id === "L4" ? { ...c, ...HOME, ...(explicit ? { homePart: "PS" } : {}) } : c)),
  };
}

const texts = (prims: Prim[]) => prims.filter((p): p is Extract<Prim, { t: "text" }> => p.t === "text");

describe("lock power supply at the home end of L4", () => {
  for (const explicit of [true, false]) {
    const spec = withSupply(explicit);
    const w = wiringDiagram(spec);
    const box = w.homeBoxes?.find((b) => b.id === "PS")?.box;

    it(`draws the supply box at the top of L4 (${explicit ? "homePart" : "found by its terminals"})`, () => {
      expect(box).toBeDefined();
      // L4's cable comes straight down out of the box; the box is above the junction box.
      const l4 = w.segments.filter((s) => s.net === "L4" && Math.abs(s.x1 - s.x2) < 1e-9);
      const x = l4[0]!.x1;
      expect(box!.x).toBeLessThan(x);
      expect(box!.x + box!.w).toBeGreaterThan(x);
      expect(box!.y + box!.h).toBeLessThan(Math.min(...l4.map((s) => Math.min(s.y1, s.y2))));
      expect(box!.y + box!.h).toBeLessThan(w.junctionBox!.y);
      // No "To Lock Power Supply" words: the box names the supply.
      expect(texts(w.prims).some((t) => t.s.includes("Lock Power Supply") && t.tag === "home")).toBe(false);
    });

    it("prints the terminals as named, the product and the rating", () => {
      const words = texts(w.prims).map((t) => t.s);
      expect(words).toContain("OUTPUT 1");
      expect(words).toContain("NC");
      expect(words).toContain("COM");
      expect(words).toContain("AL600ULACM");
      expect(words).toContain("3.5 A max");
      // Schneider's screw terminals, 6.75 pt apart, and no name line longer than the box is tall.
      const screws = w.prims.filter((p): p is Extract<Prim, { t: "circle" }> => p.t === "circle" && p.tag === "screwTerminal");
      expect(screws).toHaveLength(2);
      expect((screws[1]!.cx - screws[0]!.cx) * 72).toBeCloseTo(6.75, 2);
      const names = texts(w.prims).filter((t) => t.tag === "homeName");
      for (const t of names) expect(textWidth(t.s, t.size) * 72).toBeLessThanOrEqual(Math.max(33, box!.h * 72) + 3);
      // L4 is tagged twice, as every other run: under the supply and at the lock.
      expect(texts(w.prims).filter((t) => t.tag === "cableCode" && t.s === "L4")).toHaveLength(2);
      // Red lands on NC, Black on COM: each conductor rises to its own pin.
      const red = w.segments.filter((s) => s.net === "L4#0" && s.y1 < w.junctionBox!.y);
      const black = w.segments.filter((s) => s.net === "L4#1" && s.y1 < w.junctionBox!.y);
      expect(Math.min(...red.map((s) => s.x1))).toBeLessThan(Math.min(...black.map((s) => s.x1)));
    });

    it("keeps wires out of the box and off each other", () => {
      expect(findCrossings(w.segments).length).toBe(findCrossings(wiringDiagram(DOOR_MAGLOCK).segments).length);
      // Only L4's own conductors enter the supply box.
      const inside = w.segments.filter((s) => segmentEntersBox(s, box!));
      expect(inside.every((s) => s.net.startsWith("L4#"))).toBe(true);
      expect(newCollisions(spec)).toEqual([]);
    });

    it("keeps the supply off the door: no key number, no elevation bubble", () => {
      expect(homePartIds(spec).has("PS")).toBe(true);
      expect(keyNumbers(spec).has("PS")).toBe(false);
      const d = generateTypical(spec).drawing;
      const keyWords = texts(d.prims).filter((t) => /Lock Power Supply|AL600/.test(t.s) && t.tag !== "homeName");
      expect(keyWords).toEqual([]);
      // Six keyed parts, as B4 without the supply.
      expect(keyNumbers(spec).size).toBe(keyNumbers(DOOR_MAGLOCK).size);
    });

    it("passes the checker", () => {
      const r = checkTypicalSpec(spec);
      expect(r.circuit).toEqual([]);
      expect(r.pass).toBe(true);
    });
  }

  it("prints homeTerminals beside the home words when there is no supply part", () => {
    const spec = { ...DOOR_MAGLOCK, cables: DOOR_MAGLOCK.cables.map((c) => (c.id === "L4" ? { ...c, ...HOME } : c)) };
    const w = wiringDiagram(spec);
    const lines = texts(w.prims).filter((t) => t.tag === "homeTerminals").map((t) => t.s);
    expect(lines).toEqual(["Red: OUTPUT 1 NC", "Black: OUTPUT 1 COM"]);
    expect(newCollisions(spec)).toEqual([]);
  });

  it("does not repeat landings the notes already list (Verkada)", () => {
    const spec: TypicalSpec = {
      ...DOOR_MAGLOCK,
      cables: DOOR_MAGLOCK.cables.map((c) => (c.id === "L4" ? { ...c, ...HOME } : c)),
      notes: { heading: "Door Operation", paragraphs: ["Terminations: L4 Red OUTPUT 1 NC, Black OUTPUT 1 COM."] },
    };
    expect(texts(wiringDiagram(spec).prims).some((t) => t.tag === "homeTerminals")).toBe(false);
  });

  it("lifts the box clear of a neighbour's home words", () => {
    const w = wiringDiagram(withSupply(true));
    const box = w.homeBoxes![0]!.box;
    const home = texts(w.prims).filter((t) => t.tag === "home");
    // Rotated words: x is the baseline, they run upward from y.
    for (const t of home) {
      const overX = t.x + 1.3 * PT > box.x && t.x - 3.8 * PT < box.x + box.w;
      if (overX) expect(t.y - textWidth(t.s, t.size)).toBeGreaterThan(box.y + box.h);
    }
  });
});

/** Collisions this typical has that plain B4 does not (B4's own splice crossings in the box are Schneider's). */
function newCollisions(spec: TypicalSpec) {
  const key = (c: { kind: string; a: string; b: string }) => `${c.kind}|${c.a}|${c.b}`;
  const base = new Set(findCollisions(generateTypical(DOOR_MAGLOCK).drawing).map(key));
  return findCollisions(generateTypical(spec).drawing).filter((c) => !base.has(key(c)));
}
