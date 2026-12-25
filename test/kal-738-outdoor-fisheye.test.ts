// KAL-738: an outdoor i-PRO fisheye's detail says Exterior and draws an outside soffit, not a finished ceiling
// (Del Campo Foods, blind test 03 round 3, gap 8: C-1-14 at the loading dock canopy printed "Interior").
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { generatedColumn } from "../src/document/typical-drawing.ts";
import type { Typical } from "../src/document/typicals.ts";

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-738f-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const words = (typical: Typical): string => {
  const result = generatedColumn(typical)!;
  if (!result.ok) throw new Error(result.reason);
  return result.column.drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : [])).join(" | ");
};
const library = (id: string): Typical => builtinTypicalsLibrary().typicals.find((t) => t.id === id)!;

describe("an outdoor fisheye's detail", () => {
  it("reads Exterior under a soffit for the S4576LA and S4576L, with no finished ceiling", () => {
    for (const id of ["lib-camera-ip-p10", "lib-camera-ip-p4"]) {
      const drawn = words(library(id));
      expect(drawn).toContain("Surface Soffit Mounted - Exterior");
      expect(drawn).toContain("Exterior Soffit");
      expect(drawn).not.toMatch(/Interior|Finished Ceiling/);
    }
  });

  it("keeps the inside drawing for a fisheye hung indoors (P11, P12)", () => {
    for (const id of ["lib-camera-ip-p11", "lib-camera-ip-p12"]) {
      const drawn = words(library(id));
      expect(drawn).toContain("Surface Ceiling Mounted - Interior");
      expect(drawn).toContain("Finished Ceiling");
    }
  });

  it("takes the outside drawing at the loading dock and the inside one in an office", async () => {
    await ok("job", "new", "F", "--name", "F", "--systems", "Cameras");
    await ok("device", "add", "F", "--block", "WV-S4576LA", "--floor", "1", "--location", "Exterior, loading dock canopy");
    await ok("device", "add", "F", "--block", "WV-S4576LA", "--floor", "1", "--location", "Office 2");
    await ok("device", "add", "F", "--block", "WV-S4576LA", "--floor", "1");
    const headings: { typical: string; heading: string }[] = await ok("typical", "list", "F");
    const devices: { typical: string }[] = await ok("device", "list", "F");
    const titles = devices.map((device) => headings.find((t) => t.typical === device.typical)?.heading ?? "");
    expect(titles[0]).toMatch(/Surface Soffit, Exterior/);
    expect(titles[1]).toMatch(/Surface Ceiling, Interior/);
    expect(titles[2]).toMatch(/Surface Soffit, Exterior/);
  }, 120_000);
});
