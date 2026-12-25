import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { reachForProduct } from "../src/document/radio-range.ts";

/** ClickUp rebuild job 158 (Byram Lakes: 27 Verkada BR11 motions, each drawn with its coverage wedge). */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-158m-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv) as any; expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };

describe("rebuild gap 158-1", () => {
  it("the BR11 covers 15 m in a 90° fan, as Verkada's instructions draw it", () => {
    expect(reachForProduct("Verkada BR11")).toMatchObject({ role: "motion", kind: "beam", reachFt: 49, angleDeg: 90 });
  });

  it("a BR11 motion Device has a wedge you can aim", async () => {
    await ok("job", "new", "B", "--name", "B");
    await ok("device", "add", "B", "--block", "MS", "--sheet", "B01", "--at", "5,5");
    const shown = await ok("device", "range", "B", "MS-1-01");
    expect(shown.coverage).toMatchObject({ role: "motion", product: "Verkada BR11", kind: "beam", reachFt: 49, angleDeg: 90 });
    await ok("device", "range", "B", "MS-1-01", "--heading", "90");
    expect((await ok("device", "range", "B", "MS-1-01")).coverage.headingDeg).toBe(90);
  }, 90_000);
});
