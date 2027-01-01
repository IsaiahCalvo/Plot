import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot, type PlotDocument } from "../src/document/model.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { jobDoors } from "../src/document/panel-layout/doors.ts";

/**
 * KAL-700 (ClickUp job 170, Mt Holly Schools): door names run in order inside each Building, as Device tags do. EDC
 * numbers each school's readers from Rdr-1 (Mt Holly design pages 1 to 3). Counted across the job, Brainerd's doors
 * printed D-1-01, D-1-04, D-1-07 between the other schools' (gap 1). The BOM's Head End Where says which Building a tag
 * is in once tags repeat across Buildings: "ACP-1-01, ACP-1-02" read as one school's panels on a row of three (gap 16).
 */
let root = "";
afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = "";
});

async function twoSchools(): Promise<{ ok: (...argv: string[]) => Promise<any>; doc: () => PlotDocument }> {
  root = mkdtempSync(path.join(tmpdir(), "plot-700-"));
  const run = async (...argv: string[]) => (await runCommand(root, argv)) as any;
  const ok = async (...argv: string[]) => { const r = await run(...argv); expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true); return r.result; };
  await ok("job", "new", "D", "--name", "D");
  await ok("sheet", "add", "D", "--section", "B", "--floor", "1");
  await ok("sheet", "building", "D", "B01", "--building", "Brainerd");
  await ok("sheet", "building", "D", "B02", "--building", "Folwell");
  const doc = () => parsePlot(readFileSync(path.join(root, "D", "D.plt"), "utf8"));
  return { ok, doc };
}

/** Three readers far apart on each school's plan, each school with its own AC62, added in turns as a rebuild would. */
async function readersInTurns(ok: (...argv: string[]) => Promise<any>): Promise<void> {
  for (const sheet of ["B01", "B02"]) await ok("device", "add", "D", "--block", "ACP", "--sheet", sheet, "--at", "2,2", "--model", "AC62");
  for (const x of [5, 10, 15]) for (const sheet of ["B01", "B02"]) await ok("device", "add", "D", "--block", "CR", "--sheet", sheet, "--at", `${x},8`, "--typical", "A1");
}

const pointNames = (doc: PlotDocument, building: string): string[] =>
  setScheduleOf(doc, "access").groups.flatMap((group) => group.rows).filter((row) => row.cells[2] === building).map((row) => row.cells[3]!).sort();

describe("KAL-700: door names count inside each Building", () => {
  it("names each school's doors D-1-01, D-1-02, D-1-03, on the schedule and the panel pages alike", async () => {
    const { ok, doc } = await twoSchools();
    await readersInTurns(ok);
    const job = doc();
    expect(job.devices.filter((d) => d.name.startsWith("CR")).map((d) => d.name)).toEqual(["CR-1-01", "CR-1-01", "CR-1-02", "CR-1-02", "CR-1-03", "CR-1-03"]);
    const access = setScheduleOf(job, "access");
    expect(access.columns[2]!.header).toBe("Building");
    expect(access.columns[3]!.header).toBe("Point Name");
    expect(pointNames(job, "Brainerd")).toEqual(["D-1-01", "D-1-02", "D-1-03"]);
    expect(pointNames(job, "Folwell")).toEqual(["D-1-01", "D-1-02", "D-1-03"]);
    // The panel pages read the same names (one name on every page).
    const doors = jobDoors(job as never);
    const bySheet = new Map<string, string[]>();
    for (const door of doors) {
      const sheetId = (door.lead.placement as { sheetId: string }).sheetId;
      bySheet.set(sheetId, [...(bySheet.get(sheetId) ?? []), door.name]);
    }
    expect([...bySheet.values()].map((names) => names.sort())).toEqual([["D-1-01", "D-1-02", "D-1-03"], ["D-1-01", "D-1-02", "D-1-03"]]);
  }, 180_000);

  it("moves a reader door off a Door Block's name only inside the Door Block's Building", async () => {
    const { ok, doc } = await twoSchools();
    await ok("device", "add", "D", "--block", "D", "--sheet", "B01", "--at", "25,20");
    await readersInTurns(ok);
    const job = doc();
    expect(job.devices.filter((d) => d.blockId === "block-d").map((d) => d.name)).toEqual(["D-1-01"]);
    // Brainerd's CR-1-01 can't be D-1-01 beside its Door D-1-01; Folwell's CR-1-01 can.
    const brainerd = pointNames(job, "Brainerd");
    expect(brainerd).toContain("D-1-01");
    expect(new Set(brainerd).size).toBe(brainerd.length);
    expect(brainerd.filter((name) => name === "D-1-01")).toHaveLength(1);
    expect(pointNames(job, "Folwell")).toEqual(["D-1-01", "D-1-02", "D-1-03"]);
  }, 180_000);
});

const headEndWhere = (doc: PlotDocument, part: string): string[] =>
  setScheduleOf(doc, "bom").groups.filter((group) => group.heading === "Head End").flatMap((group) => group.rows).filter((row) => row.cells[4] === part).map((row) => row.cells[6]!);

describe("KAL-700: the BOM's Head End says which Building a repeated tag is in", () => {
  it("prints each school's ACP-1-01 under its school, not one ACP-1-01 for two panels", async () => {
    const { ok, doc } = await twoSchools();
    await readersInTurns(ok);
    expect(headEndWhere(doc(), "AC62")).toEqual(["ACP-1-01 in Brainerd; ACP-1-01 in Folwell"]);
  }, 180_000);

  it("keeps the plain tag while no tag repeats across Buildings", async () => {
    const { ok, doc } = await twoSchools();
    await ok("device", "add", "D", "--block", "ACP", "--sheet", "B01", "--at", "2,2", "--model", "AC62");
    await ok("device", "add", "D", "--block", "ACP", "--sheet", "B02", "--at", "2,2", "--model", "AC62", "--tag", "ACP-1-02");
    for (const sheet of ["B01", "B02"]) await ok("device", "add", "D", "--block", "CR", "--sheet", sheet, "--at", "8,8", "--typical", "A1", "--tag", sheet === "B01" ? "CR-1-01" : "CR-1-02");
    expect(headEndWhere(doc(), "AC62")).toEqual(["ACP-1-01, ACP-1-02"]);
  }, 180_000);
});
