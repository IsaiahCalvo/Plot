// A site with no plan (Camden gap 12): a plan Sheet takes a typed Drawing Scale with no floor plan
// under it, so a pole job measures its cable and prints its scale without a blank PNG to calibrate on.
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { titleBlockScaleLabel } from "../src/document/sheet.ts";

const AERIAL = path.resolve("scripts/demo/demo-aerial.png");
const { ok, fails, root } = useJob();

function b01() {
  const sheets = readPlot(path.join(root(), FILE)).document.sections.flatMap((s) => s.sheets);
  return sheets.find((s) => s.id === "B1" || s.name === "First Floor Plan")!;
}

describe("sheet scale --scale on a Sheet with no floor plan", () => {
  it("sets the scale, prints it, and measures home runs at it", async () => {
    const refused = await fails("sheet", "scale", JOB, "B01", "--from", "1,1", "--to", "2,1", "--length", "10'");
    expect(refused.error).toContain("--scale");
    const set = await ok("sheet", "scale", JOB, "B01", "--scale", `1" = 20'-0"`);
    expect(set.drawingScale).toBe(`1" = 20'-0"`);
    expect(titleBlockScaleLabel(b01())).toBe(`1" = 20'-0"`);
    await ok("device", "add", JOB, "--block", "SOL", "--sheet", "B01", "--at", "10,10", "--location", "Pole");
    await ok("device", "add", JOB, "--block", "Verkada CD63", "--sheet", "B01", "--at", "15,10", "--location", "Lot", "--switch", "SOL-1-01");
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", "15,10 10,10", "--to", "SOL-1-01", "--devices", "C-1-01");
    const shown = (await ok("schedule", "show", JOB, "cable")) as { rows?: { cells: Record<string, string> }[]; groups?: { rows: { cells: Record<string, string> }[] }[] };
    const row = (shown.groups ?? [{ rows: shown.rows ?? [] }]).flatMap((g) => g.rows).find((r) => r.cells.From === "C-1-01")!;
    // 5 in of canvas at 1" = 20'-0" on 11x17 (canvas is Arch D, 24/11 larger): 45.8 ft, plus 10 ft slack.
    expect(row.cells.Length).toBe(`${Math.ceil((5 * 240 * 11) / 24 / 12 + 10)} ft`);
    await ok("sheet", "scale", JOB, "B01", "--scale", "none");
    expect(titleBlockScaleLabel(b01())).toBe("NTS");
  });

  it("refuses a scale that is not one, and a Sheet that has a floor plan", async () => {
    expect((await fails("sheet", "scale", JOB, "B01", "--scale", "big")).error).toContain("not one");
    await ok("sheet", "plan", JOB, "B01", "--file", AERIAL);
    expect((await fails("sheet", "scale", JOB, "B01", "--scale", `1" = 20'-0"`)).error).toContain("has a floor plan");
  });
});
