// Bughunt 18: bughunt 17's left list, then a three-story K-12 addition (docs/ui/build-v4/BUGHUNT-18.md).
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { floorLabel, floorsApart, parseFloor } from "../src/document/floor-label.ts";
import { retitleForFloor } from "../src/document/duplicate.ts";
import { buildRiserModel, type RiserHost } from "../src/document/riser/riser-model.ts";
import { floorName } from "../src/document/riser/riser-words.ts";

let root = "";
const PLAN = path.resolve("scripts/demo/demo-floor-plan.pdf");

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  if (reply.ok) throw new Error(`${argv.join(" ")} should have failed`);
  return reply.error;
}
const docOf = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
type Rows = { rows: { cells: Record<string, string> }[]; heading?: string };
const groups = async (job: string, table: string) => {
  const shown = (await ok("schedule", "show", job, table)) as Rows & { groups?: Rows[] };
  return shown.groups ?? [shown];
};
const cells = async (job: string, table: string) => (await groups(job, table)).flatMap((g) => g.rows.map((r) => r.cells));

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-bh18-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("bughunt 18: floors below grade", { timeout: 180000 }, () => {
  const JOB = "Garage";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("sheet", "plan", JOB, "B01", "--file", PLAN);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Parking Level P1", "--floor", "P1");
    await ok("sheet", "plan", JOB, "B02", "--file", PLAN);
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Parking Level P2", "--floor", "-2");
    await ok("sheet", "plan", JOB, "B03", "--file", PLAN);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "105");
    await ok("closet", "add", JOB, "--floor", "P1", "--name", "IDF P1", "--room", "P1-01");
    await ok("closet", "spot", JOB, "MDF", "--sheet", "B01", "--at", "17.9,7.1");
    await ok("closet", "spot", JOB, "IDF P1", "--sheet", "B02", "--at", "17.9,7.1");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "16.2,9.8", "--location", "Lobby");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "17.9,7.6", "--location", "MDF");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "16.2,9.8", "--at", "12,9", "--location", "Garage");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B02", "--at", "16.2,15.9", "--location", "Garage Stair");
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B03", "--at", "16.2,9.8", "--location", "Garage");
    await ok("closet", "land-all", JOB);
  }, 180000);

  it("reads P1, Level P1, B1 and -1 as the first level below grade, and refuses 0", async () => {
    expect(parseFloor("P1")).toBe(-1);
    expect(parseFloor("level p2")).toBe(-2);
    expect(parseFloor("B1")).toBe(-1);
    expect(parseFloor("-1")).toBe(-1);
    expect(parseFloor("3")).toBe(3);
    for (const bad of ["0", "P0", "abc", "", "1.5", "-12"]) expect(parseFloor(bad)).toBeNull();
    expect(floorLabel(-1)).toBe("P1");
    expect(floorName(-2)).toBe("Level P2");
    expect(floorsApart(-1, 1)).toBe(1);
    expect(floorsApart(-2, 3)).toBe(4);
    expect(await fails("sheet", "add", JOB, "--section", "B", "--floor", "0")).toContain("P1 for the first level below grade");
    expect(await fails("closet", "add", JOB, "--floor", "abc", "--name", "X")).toContain("P1");
  });

  it("tags the garage's Devices and cables P1 and P2, and titles their schedule groups Level P1", async () => {
    const names = docOf(JOB).devices.map((d) => d.name).sort();
    expect(names).toEqual(expect.arrayContaining(["C-P1-01", "C-P1-02", "C-P2-01", "CR-P1-01", "C-1-01"]));
    const cable = await cells(JOB, "cable");
    const tags = cable.map((row) => row["Cable Tag"]);
    expect(tags).toEqual(expect.arrayContaining(["C-P1-01", "C-P2-01", "CR-D-P1-01", "C-01-01"]));
    expect(tags.join(" ")).not.toMatch(/-00-|--1|-0-/);
    const headings = (await groups(JOB, "cable")).map((g) => g.heading);
    expect(headings).toEqual(["Level P2", "Level P1", "Floor 1"]);
    const camera = await cells(JOB, "camera");
    expect(camera.find((row) => Object.values(row).includes("C-P1-01"))!.Floor).toBe("P1");
  });

  it("draws the riser bottom up with P2 under P1 under the 1st floor, and no floor 0", () => {
    const model = buildRiserModel(docOf(JOB) as unknown as RiserHost);
    expect(model.buildings[0]!.floors).toEqual([1, -1, -2]);
  });

  it("numbers a new Device below grade past a typed tag, and retitles a duplicated Sheet", async () => {
    await ok("device", "add", JOB, "--block", "C", "--floor", "P1", "--tag", "C-P1-07");
    await ok("device", "add", JOB, "--block", "C", "--floor", "P1");
    expect(docOf(JOB).devices.map((d) => d.name)).toContain("C-P1-08");
    expect(retitleForFloor("First Floor Plan", 1, -1)).toBe("Level P1 Plan");
    expect(retitleForFloor("Parking Level P1", -1, -2)).toBe("Parking Level P2");
    expect(retitleForFloor("First Floor Plan", 1, 2)).toBe("Second Floor Plan");
  });
});
