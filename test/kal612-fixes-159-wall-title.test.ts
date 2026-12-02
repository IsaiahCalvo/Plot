// KAL-612 fixes 159, item 2: a wall page that draws no rack is "Wall Layouts", as Schneider titles Galaxy's rack-less
// security walls (SE-006 Package 1, SEC-G01-P1 "Security Wallfield Layouts"); Drinq Linq's G01 (blind test set 2 job 04
// round 4 gap 3) hung the switch on the wall and still read "Wall Layouts and Rack Elevations".
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";

let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-f159-title-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const gTitles = (job: string): string[] => {
  const doc = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
  return doc.sections.find((s) => s.letter === "G")!.sheets.map((s) => s.titleBlock.drawingTitle);
};

describe("the title of a wall page with no rack (fixes 159)", () => {
  it("reads Wall Layouts with no rack, and Wall Layouts and Rack Elevations once a rack is drawn", async () => {
    await ok("job", "new", "T", "--name", "T");
    await ok("closet", "add", "T", "--floor", "1", "--name", "MDF");
    for (const x of [3, 4, 5, 6, 7, 8]) await ok("device", "add", "T", "--block", "C", "--sheet", "B01", "--at", `${x},6`);
    await ok("closet", "wall", "T", "MDF", "--rack", "12");
    expect(gTitles("T")).toContain("Wall Layouts and Rack Elevations");
    await ok("closet", "wall", "T", "MDF", "--rack", "none");
    expect(gTitles("T")).toContain("Wall Layouts");
    expect(gTitles("T").some((title) => /Rack Elevations/.test(title))).toBe(false);
  }, 120_000);
});
