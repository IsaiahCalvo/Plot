import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { inOutWord } from "../src/document/set-schedules/camera.ts";

/**
 * KAL-677 item 2, blind test 03 (Del Campo): every WV-S25500-V3LN printed Outdoor off its outdoor wall Typical,
 * though EDC's Scope puts CAM-01 to CAM-08 inside the warehouse. The Location says where a camera is first.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-677-inout-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };

describe("In/Out follows the Location before the Typical", () => {
  it("reads weather words, then room words, then the Typical", () => {
    expect(inOutWord("Warehouse, on wood truss", true)).toBe("Indoor");
    expect(inOutWord("Hallway to Loading Dock", true)).toBe("Indoor");
    expect(inOutWord("Exterior, loading dock wall", true)).toBe("Outdoor");
    expect(inOutWord("Main entrance canopy", false)).toBe("Outdoor");
    expect(inOutWord("", true)).toBe("Outdoor");
    expect(inOutWord("", false)).toBe("Indoor");
  });

  it("prints an outdoor-rated i-PRO dome in a warehouse as Indoor on the Camera Schedule", async () => {
    await ok("job", "new", "D", "--name", "D");
    await ok("device", "add", "D", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", "5,5", "--location", "Warehouse");
    await ok("device", "add", "D", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", "8,5", "--location", "Exterior, north wall");
    await ok("device", "add", "D", "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", "11,5");
    const table = await ok("schedule", "show", "D", "camera");
    const rows = table.groups.flatMap((group: any) => group.rows.map((row: any) => row.cells));
    expect(rows.map((row: Record<string, string>) => [row["Block Name"], row["In/Out"]])).toEqual([
      ["C-1-01", "Indoor"],
      ["C-1-02", "Outdoor"],
      ["C-1-03", "Outdoor"],
    ]);
  }, 90_000);
});
