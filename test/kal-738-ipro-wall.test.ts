// KAL-738: i-PRO's outdoor dome on a wall buys i-PRO's own wall mount pair and no surge protector
// (Del Campo Foods, blind test 03 round 3, gap 3: EDC's calculator buys 7 WV-QWL500-W and 7 WV-QJB500-W, no surge).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { EDC_N42 } from "../src/document/typical-gen/presets/camera-mounts.ts";

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-738w-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const rowsOf = (table: any): Record<string, string>[] => table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));

describe("N42, the WV-S25500-V3LN on an outside wall", () => {
  it("is the camera, the WV-QWL500-W bracket and the WV-QJB500-W adapter box, with no surge protector", () => {
    const words = JSON.stringify(EDC_N42.parts);
    for (const part of ["WV-S25500-V3LN", "WV-QWL500-W", "WV-QJB500-W"]) expect(words).toContain(part);
    expect(words).not.toMatch(/ditek|surge|DTK-/i);
    expect(JSON.stringify(EDC_N42.cables)).not.toMatch(/ditek/i);
  });

  it("buys both mounts and no surge protector, and prints Outdoor and Wall", async () => {
    await ok("job", "new", "W", "--name", "W", "--systems", "Cameras");
    await ok("device", "add", "W", "--block", "WV-S25500-V3LN", "--sheet", "B01", "--at", "5,5", "--location", "Exterior wall", "--typical", "library:N42");
    const row = rowsOf(await ok("schedule", "show", "W", "camera"))[0]!;
    expect([row["In/Out"], row["Installation"], row["Part Number 1"], row["Part Number 2"]]).toEqual(["Outdoor", "Wall", "WV-QWL500-W", "WV-QJB500-W"]);
    const bom = JSON.stringify(await ok("schedule", "show", "W", "bom"));
    expect(bom).toContain("WV-QWL500-W");
    expect(bom).toContain("WV-QJB500-W");
    expect(bom).not.toContain("DTK-MRJPOES");
    expect((await ok("check", "W")).pass).toBe(true);
  }, 120_000);
});
