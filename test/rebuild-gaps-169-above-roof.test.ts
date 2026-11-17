import { describe, expect, it } from "vitest";
import { checkTypicalSpec } from "../src/agent/check.ts";
import { resolveHeights } from "../src/document/typical-gen/heights.ts";
import { outsideBuilding } from "../src/document/typical-gen/elev-bounds.ts";
import { TAP } from "../src/document/typical-gen/presets/cellular-parts.ts";
import type { PartSpec, TypicalSpec } from "../src/document/typical-gen/types.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

// Black Horse Pike (job 169 gap 14): the wall panel Typicals copied from job 106 put the panel at 15 ft on a
// section whose roof sat at 11 ft. M04 and M05 printed the panel outside the building; spec check said nothing.
const PANEL: PartSpec = {
  id: "DM1", kind: "serverAntenna", label: "Wall Panel Antenna", keyText: "WilsonPro, Wall Panel Antenna, 50 Ohm, 314473", productId: "WilsonPro 314473",
  size: { w: 7.6, h: 7.6, d: 2 }, mount: { heightIn: 180, ref: "floor" }, slot: "wall", face: "both",
  terminals: [{ name: "N", text: "N-FEMALE", jack: "n", role: "data" }],
};

function panelSpec(panelIn: number, ceilingIn = 108, roofIn = 132): TypicalSpec {
  return {
    code: "M5", title: "Miscellaneous Type M5 Detail", font: "arial",
    context: {
      kind: "elev", ceilingIn,
      views: [{ caption: "Wall Section - Wall Panel Antenna with -7 dB Tap", mount: "section", widthIn: 96, ceilingIn, roofIn, scale: 1 / 48, parts: ["TAP", "DM1"], at: { TAP: 30, DM1: 60 }, runs: [{ from: "TAP", to: "DM1", words: ["J2"] }] }],
    },
    parts: [{ ...TAP, mount: { heightIn: ceilingIn + 10, ref: "floor" } }, { ...PANEL, mount: { heightIn: panelIn, ref: "floor" } }],
    cables: [],
  } as unknown as TypicalSpec;
}

const warn = (spec: TypicalSpec) => outsideBuilding(spec, resolveHeights(spec).aff);

describe("a part drawn above the section's roof (Black Horse Pike, job 169 gap 14)", () => {
  it("warns when the wall panel sits above the roof", () => {
    const lines = warn(panelSpec(180));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^DM1 \(Wall Panel Antenna\) is at 15'-0" .*above its roof at 11'-0", so it draws outside the building/);
  });

  it("spec check lists it with the drawing's height problems", () => {
    const check = checkTypicalSpec(panelSpec(180));
    expect(check.drawing.error).toBeUndefined();
    expect(check.drawing.conflicts.some((line) => line.includes("outside the building"))).toBe(true);
  });

  it("warns when an indoor antenna hangs over the finished ceiling", () => {
    expect(warn(panelSpec(120))[0]).toMatch(/above the finished ceiling at 9'-0"/);
  });

  it("says nothing once the panel is on a 20 ft gym wall under the roof", () => {
    expect(warn(panelSpec(180, 240, 264))).toEqual([]);
  });

  it("says nothing of any library Typical: roof gear stands on a mast, taps sit over the ceiling", () => {
    const hits = builtinTypicalsLibrary().typicals.flatMap((t) => (t.wiring ? warn(t.wiring).map((line) => `${t.family}${t.number}: ${line}`) : []));
    expect(hits).toEqual([]);
  });
});
