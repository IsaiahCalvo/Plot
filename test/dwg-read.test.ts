import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DWG_DAMAGED, DWG_TOO_NEW, dwgToDxf, dwgTooOld, dwgVersion, dwgWords } from "../src/document/dwg-read.ts";
import { pathPoints } from "../src/document/dxf-geom.ts";
import { readDxf } from "../src/document/dxf-read.ts";
import { isDwgFile } from "../src/document/dxf-tags.ts";
import { dxfPlacedNote } from "../src/sheet/dxf-plan.ts";

const file = (name: string): Uint8Array => new Uint8Array(readFileSync(`test/fixtures/dwg/${name}`));
const TWIN = readDxf(file("xy-param.dxf"));

/** Every point of every path, rounded, sorted: the drawing's geometry with order left out. */
function shape(plan: ReturnType<typeof readDxf>): string[] {
  return plan.paths.flatMap((p) => pathPoints(p)).map((p) => `${p.x.toFixed(4)},${p.y.toFixed(4)}`).sort();
}

describe("DWG floor plans (vendor/dwg)", () => {
  it("reads a DWG saved by AutoCAD to the same geometry as its DXF twin", async () => {
    const made = await dwgToDxf(file("xy-param.dwg"));
    expect(made.version).toBe("AC1032");
    expect(made.skipped).toBe(0);
    const plan = readDxf(made.dxf);
    expect(plan.pieces).toBe(TWIN.pieces);
    expect(plan.units).toEqual(TWIN.units);
    for (const k of ["minX", "minY", "maxX", "maxY"] as const) expect(plan.extents[k]).toBeCloseTo(TWIN.extents[k], 6);
    expect(shape(plan)).toEqual(shape(TWIN));
  });

  it("reads the same drawing saved as DWG 2000 and DWG 2004", async () => {
    for (const [name, version] of [["xy-param-r2000.dwg", "AC1015"], ["xy-param-r2004.dwg", "AC1018"]] as const) {
      const made = await dwgToDxf(file(name));
      expect(made.version).toBe(version);
      const plan = readDxf(made.dxf);
      expect(plan.pieces).toBe(TWIN.pieces);
      expect(shape(plan)).toEqual(shape(TWIN));
    }
  });

  it("tells a damaged DWG, a too-new one and a too-old one apart", async () => {
    const good = file("xy-param.dwg");
    const cut = good.slice(0, 3000);
    await expect(dwgToDxf(cut)).rejects.toThrow(DWG_DAMAGED);
    const noise = good.slice();
    for (let i = 0x200; i < noise.length; i += 7) noise[i] = (noise[i]! * 31 + 17) & 0xff;
    await expect(dwgToDxf(noise)).rejects.toThrow(DWG_DAMAGED);
    // The reader still works after a file that failed.
    expect((await dwgToDxf(good)).version).toBe("AC1032");
    const newer = good.slice();
    newer.set(new TextEncoder().encode("AC1040"), 0);
    await expect(dwgToDxf(newer)).rejects.toThrow(DWG_TOO_NEW);
    const older = new Uint8Array([...new TextEncoder().encode("AC1004"), ...new Uint8Array(200)]);
    await expect(dwgToDxf(older)).rejects.toThrow(dwgTooOld("R9"));
    await expect(dwgToDxf(new TextEncoder().encode("AC2.10\0\0\0"))).rejects.toThrow(dwgTooOld("2.10"));
  });

  it("knows a DWG by its name and its first bytes", () => {
    expect(isDwgFile({ name: "Level 1.DWG" })).toBe(true);
    expect(isDwgFile({ name: "plan.dxf" })).toBe(false);
    expect(dwgVersion(file("xy-param.dwg"))).toBe("AC1032");
    expect(dwgVersion(file("xy-param.dxf"))).toBeNull();
  });

  it("words the DXF reader's refusals for the DWG the person picked", () => {
    expect(dwgWords(new Error("That DXF has nothing in model space.")).message).toBe("That DWG has nothing in model space.");
    // 183 damaged copies of the three fixtures: with every part unreadable, it blamed the layers.
    const none = new Error("That DXF has nothing Plot can draw. Check that the floor plan's layers are on and thawed, then save it again.");
    expect(dwgWords(none).message).toContain("layers are on");
    expect(dwgWords(none, 197).message).toBe(DWG_DAMAGED);
    expect(dxfPlacedNote("A.dwg", { units: TWIN.units, capped: false, farOff: 0 }, 3)).toContain("could not read 3 parts of the drawing");
  });
});
