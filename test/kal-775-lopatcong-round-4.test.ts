import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { cropCuts } from "../src/agent/crop-cuts.ts";

/**
 * KAL-775, blind test 01 round 4 (Lopatcong MS, access control): the bugs the round found.
 * Steps from plot-result-4/gaps.md.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-775-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = async (...argv: string[]): Promise<any> => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };

describe("bug 3: the Pending RFI Log's last lines and page render --crop", () => {
  it("names the lines a crop cuts and the crop that shows the whole row", async () => {
    await ok("job", "new", "R", "--name", "R", "--systems", "Access Control");
    await ok("front", "rfi", "R", "--description", "The door map marks three Fire/Panic Doors with no reader (two on the ground floor, one on the second). We leave them as they are. Confirm they need no new hardware.");
    const pdf = path.join(root, "a03.pdf");
    const shown = await ok("page", "render", "R", "A03", "--pdf", pdf, "--crop", "8,1,4,5");
    // The round's crop starts right of the RFI Description column's left edge: "hardware." sits wholly left of it.
    expect(shown.note).toMatch(/past the crop's left edge/);
    expect(shown.cropCuts.lines.join("\n")).toContain("The door map marks three Fire/Panic Doors with no");
    expect(shown.cropCuts.wider.x).toBeLessThan(8);
    const whole = await ok("page", "render", "R", "A03", "--pdf", pdf, "--crop", [shown.cropCuts.wider.x, 1, shown.cropCuts.wider.w, 5].join(","));
    expect(whole.cropCuts).toBeUndefined();
    expect(whole.note).toBeUndefined();
  }, 120_000);

  it("leaves lines inside the crop, or wholly outside it, alone", () => {
    const line = (text: string, xPt: number, wPt: number, yPt: number) => ({ text, x: xPt, y: yPt, w: wPt, size: 8, cx: xPt + wPt / 2, cy: yPt - 4 });
    const paper = { widthIn: 17, heightIn: 11 };
    expect(cropCuts([line("inside", 600, 50, 200), line("left of it", 100, 50, 200), line("below it", 500, 200, 600)], { x: 8, y: 1, w: 4, h: 5 }, paper)).toBeNull();
    const cut = cropCuts([line("across the right edge", 830, 100, 200)], { x: 8, y: 1, w: 4, h: 5 }, paper)!;
    expect([cut.left, cut.right, cut.wider.x]).toEqual([0, 1, 8]);
    expect(cut.wider.x + cut.wider.w).toBeGreaterThan(930 / 72);
  });
});
