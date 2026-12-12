import { describe, expect, it } from "vitest";
import { DOOR_MAGLOCK, findCollisions, generateTypical, type Prim, type TypicalSpec } from "../src/document/typical-gen/index.ts";
import { findCrossings } from "../src/document/typical-gen/check.ts";
import { homePartIds } from "../src/document/typical-gen/home-part.ts";
import { keyNumbers } from "../src/document/typical-gen/parts.ts";
import { wiringDiagram } from "../src/document/typical-gen/wiring.ts";
import { checkTypicalSpec } from "../src/agent/check.ts";
import type { PartSpec } from "../src/document/typical-gen/types.ts";

/**
 * A door typical never draws the lock power supply (Isaiah's ruling,
 * 2026-10-02, end of docs/spec/v2/typicals-decisions.md): L4 ends in its
 * words, "To Lock Power Supply". A supply part an agent adds to a door spec
 * stays off the drawing, the elevation and the key list.
 */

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

describe("door typicals never draw the lock power supply", () => {
  for (const explicit of [true, false]) {
    const spec = withSupply(explicit);
    const w = wiringDiagram(spec);

    it(`ends L4 in "To Lock Power Supply", with no supply box (${explicit ? "homePart" : "found by its terminals"})`, () => {
      expect(w.homeBoxes ?? []).toEqual([]);
      expect(w.prims.some((p) => p.t === "rect" && String(p.tag ?? "").startsWith("homePart:"))).toBe(false);
      expect(texts(w.prims).filter((t) => t.tag === "home").map((t) => t.s).join(" ")).toContain("To Lock Power Supply");
      expect(texts(w.prims).some((t) => t.s === "AL600ULACM")).toBe(false);
    });

    it("keeps the supply off the door: no key number, no elevation words", () => {
      expect(homePartIds(spec).has("PS")).toBe(true);
      expect(keyNumbers(spec).has("PS")).toBe(false);
      expect(keyNumbers(spec).size).toBe(keyNumbers(DOOR_MAGLOCK).size);
      const d = generateTypical(spec).drawing;
      expect(texts(d.prims).filter((t) => /AL600/.test(t.s))).toEqual([]);
    });

    it("adds no crossings or collisions, and passes the checker", () => {
      expect(findCrossings(w.segments).length).toBe(findCrossings(wiringDiagram(DOOR_MAGLOCK).segments).length);
      expect(newCollisions(spec)).toEqual([]);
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
});

/** Collisions this typical has that plain B4 does not (B4's own splice crossings in the box are Schneider's). */
function newCollisions(spec: TypicalSpec) {
  const key = (c: { kind: string; a: string; b: string }) => `${c.kind}|${c.a}|${c.b}`;
  const base = new Set(findCollisions(generateTypical(DOOR_MAGLOCK).drawing).map(key));
  return findCollisions(generateTypical(spec).drawing).filter((c) => !base.has(key(c)));
}
