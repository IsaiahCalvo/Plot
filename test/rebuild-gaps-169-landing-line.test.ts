import { describe, expect, it } from "vitest";
import { checkTypicalSpec } from "../src/agent/check.ts";
import { undrawnLandings } from "../src/document/typical-gen/detail.ts";
import { CELLULAR_M7 } from "../src/document/typical-gen/presets/cellular.ts";
import type { TypicalSpec } from "../src/document/typical-gen/types.ts";

// Black Horse Pike (job 169 gap 15): the M1 / M2 head ends have two surge protectors. The ground wire landed on
// SP and SP2 in the conductors, but the ground line dropped on SP alone, so the detail drew SP2 with no ground
// screw and spec check passed. The lines are the drawing; a landing no line draws must fail the check.
const SP2 = { ...CELLULAR_M7.parts.find((part) => part.id === "SP")!, id: "SP2", keyAs: "SP" };

function twoSurges(dropOnSp2: boolean): TypicalSpec {
  const cables = CELLULAR_M7.cables.map((cable) => (cable.id === "GND" ? { ...cable, conductors: [{ color: "Green", to: [{ part: "SP", terminal: "GND" }, { part: "SP2", terminal: "GND" }] }] } : cable));
  const avLines = CELLULAR_M7.avLines!.map((line) => (line.cable === "GND" && dropOnSp2 ? { ...line, drops: [...line.drops, { part: "SP2", lands: ["GND"] }] } : line));
  return { ...CELLULAR_M7, parts: [...CELLULAR_M7.parts, SP2], cables, avLines, deviceOrder: [...(CELLULAR_M7.deviceOrder ?? []), "SP2"] };
}

describe("a landing no line draws (Black Horse Pike, job 169 gap 15)", () => {
  it("names the ground wire on SP2's ground screw", () => {
    expect(undrawnLandings(twoSurges(false))).toEqual(["GND Green on SP2 GND"]);
  });

  it("fails spec check, with the landing among the conductors the drawing leaves off", () => {
    const check = checkTypicalSpec(twoSurges(false));
    expect(check.drawing.undrawn).toContain("GND Green on SP2 GND");
    expect(check.drawing.ok).toBe(false);
    expect(check.pass).toBe(false);
  });

  it("passes once the ground line drops on SP2 too", () => {
    expect(undrawnLandings(twoSurges(true))).toEqual([]);
    const check = checkTypicalSpec(twoSurges(true));
    expect(check.drawing.undrawn).toEqual([]);
  });

  it("finds nothing on the library M7 as it ships", () => {
    expect(undrawnLandings(CELLULAR_M7)).toEqual([]);
    expect(checkTypicalSpec(CELLULAR_M7).drawing.undrawn).toEqual([]);
  });
});
