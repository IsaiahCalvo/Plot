// plot device import --survey (South Amboy gap 10): Survey's points on a plan page placed as Devices on the
// Sheet whose floor plan is that page, through where the plan sits, with no picture reading.
import { mkdtempSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { underlayToViewport } from "../src/document/scale.ts";

const AERIAL = path.resolve("scripts/demo/demo-aerial.png"); // 1200 x 800 px
const { ok, fails, root } = useJob(async ({ ok }) => {
  await ok("sheet", "plan", JOB, "B01", "--file", AERIAL);
});

const dir = mkdtempSync(path.join(os.tmpdir(), "survey-points-"));
function pointsFile(name: string, body: unknown): string {
  const file = path.join(dir, name);
  writeFileSync(file, JSON.stringify(body));
  return file;
}

// Survey marked the same page at twice the resolution: 2400 x 1600.
const SURVEY = {
  format: "survey-points",
  version: 1,
  source: "Lot layout.png",
  pages: [{
    page: 1, width: 2400, height: 1600,
    points: [
      { x: 600, y: 400, tag: "CAM-001", category: "Camera", location: "North Lot" },
      { x: 1800, y: 1200, tag: "CAM-002", category: "Camera" },
      { x: 1200, y: 800, tag: "POLE-1", category: "Solar" },
      { x: 100, y: 100, tag: "X-9", category: "Mystery" },
    ],
  }],
};

function placement() {
  const sheet = readPlot(path.join(root(), FILE)).document.sections.flatMap((s) => s.sheets).find((s) => s.name === "First Floor Plan")!;
  return sheet.viewport.underlay!.placement;
}

describe("plot device import --survey", () => {
  it("places each mapped point where Survey put it on the page, keeps its tag and location, and skips the rest", async () => {
    const file = pointsFile("lot.json", SURVEY);
    const reply = await ok("device", "import", JOB, "--survey", file, "--sheet", "B01", "--map", "Camera=Verkada CD63:N12,Solar=SOL");
    expect(reply.placed).toEqual({ "Verkada CD63": 2, SOL: 1 });
    expect(reply.skipped).toEqual([{ tag: "X-9", category: "Mystery", why: "no Block of that name: give --map" }]);
    const devices = (await ok("device", "list", JOB)) as { device: string; at: [number, number]; typical: string; fields: Record<string, string> }[];
    const cam = devices.find((d) => d.fields.oldTag === "CAM-001")!;
    const want = underlayToViewport({ u: 0.25, v: 0.25 }, placement());
    expect(cam.at[0]).toBeCloseTo(want.xIn, 2);
    expect(cam.at[1]).toBeCloseTo(want.yIn, 2);
    expect(cam.typical).toBe("N12");
    expect(cam.fields.location).toBe("North Lot");
    expect(devices.find((d) => d.fields.oldTag === "POLE-1")?.device).toBe("SOL-1-01");
    // A second import finds every point already placed.
    expect((await fails("device", "import", JOB, "--survey", file, "--sheet", "B01", "--map", "Camera=Verkada CD63,Solar=SOL")).error).toContain("already on the job");
  });

  it("refuses a page of another shape, a missing page, and a file that is not Survey's", async () => {
    const wide = pointsFile("wide.json", { ...SURVEY, pages: [{ ...SURVEY.pages[0], width: 3000 }] });
    expect((await fails("device", "import", JOB, "--survey", wide, "--sheet", "B01")).error).toContain("another shape");
    const file = pointsFile("lot2.json", SURVEY);
    expect((await fails("device", "import", JOB, "--survey", file, "--sheet", "B01", "--page", "3")).error).toContain("no page 3");
    const other = pointsFile("other.json", [{ block: "C" }]);
    expect((await fails("device", "import", JOB, "--survey", other, "--sheet", "B01")).error).toContain("survey-points");
  });

  it("dry run places nothing", async () => {
    const file = pointsFile("lot3.json", SURVEY);
    const before = ((await ok("device", "list", JOB)) as unknown[]).length;
    await ok("device", "import", JOB, "--survey", file, "--sheet", "B01", "--map", "Camera=Verkada CD63,Solar=SOL", "--dry-run");
    expect(((await ok("device", "list", JOB)) as unknown[]).length).toBe(before);
  });

  it("places a model Plot has no Block for on its nearest Block, typed as itself (hub jobs 120 gap 2, 121 gap 5)", async () => {
    const file = pointsFile("older.json", { ...SURVEY, pages: [{ page: 1, width: 2400, height: 1600, points: [
      { x: 500, y: 500, tag: "OLD-1", category: "CB52-TE" },
      { x: 700, y: 500, tag: "OLD-2", category: "CD62-E" },
      { x: 900, y: 500, tag: "OLD-3", category: "CD42-E-F" },
    ] }] });
    await ok("device", "import", JOB, "--survey", file, "--sheet", "B01");
    const devices = (await ok("device", "list", JOB)) as { block: string; fields: Record<string, string> }[];
    const got = (tag: string) => devices.find((d) => d.fields.oldTag === tag)!;
    expect([got("OLD-1").block, got("OLD-1").fields.model]).toEqual(["Verkada CB52-E", "CB52-TE"]);
    expect([got("OLD-2").block, got("OLD-2").fields.model]).toEqual(["Verkada CD63-E", "CD62-E"]);
    expect([got("OLD-3").block, got("OLD-3").fields.model]).toEqual(["Verkada CD43-E", "CD42-E-F"]);
  });
});
