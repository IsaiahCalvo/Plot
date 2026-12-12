import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** `plot front ...`: cover, Legend, Drawing List and the issue record. */

const { ok, fails, revision } = useJob(async (cli) => {
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5");
});

describe("plot front", () => {
  it("adds A01 to A03 as one step, reads them back, and undoes it", async () => {
    const step = await ok("front", "add", JOB);
    expect(step.changes.added).toEqual(["Sheet A01", "Sheet A02", "Sheet A03"]);
    const front = await ok("front", "show", JOB);
    expect(front.sheets.map((s: any) => [s.sheet, s.kind])).toEqual([["A01", "cover"], ["A02", "legend"], ["A03", "drawingList"]]);
    expect(front.legend.find((row: any) => row.code === "C")).toMatchObject({ block: "Camera", code: "C", placed: 1, hidden: false });
    await ok("undo", JOB);
    expect((await ok("front", "show", JOB)).sheets).toEqual([]);
  });

  it("sets the cover's facts and the status", async () => {
    await ok("front", "add", JOB);
    const step = await ok("front", "set", JOB, "--jobNumber", "24-118", "--submittalNumber", "SE-011", "--status", "for record");
    expect(step.changes.changed).toContain("Front of the set");
    const front = await ok("front", "show", JOB);
    expect(front.cover).toMatchObject({ jobNumber: "24-118", submittal: "SE-011", status: "For Record" });
  });

  it("hides a Legend row, adds an abbreviation and combines the Drawing List onto the Legend", async () => {
    await ok("front", "add", JOB);
    await ok("front", "legend", JOB, "C", "hide");
    expect((await ok("front", "show", JOB)).legend[0].hidden).toBe(true);
    await ok("front", "abbreviation", JOB, "PTZ", "--meaning", "Pan Tilt Zoom");
    expect((await ok("front", "show", JOB)).ownAbbreviations).toEqual([{ code: "PTZ", meaning: "Pan Tilt Zoom" }]);
    await ok("front", "combine", JOB, "on");
    expect((await ok("front", "show", JOB)).fields.combine).toBe(true);
  });

  it("records revision 0, then 1, on every title block and in the Drawing List", async () => {
    await ok("front", "add", JOB);
    const first = await ok("front", "revision", JOB, "--description", "Issued for Submittal", "--by", "IC", "--date", "10/02/26");
    expect(first.changes.added).toEqual(["Revision 0"]);
    await ok("front", "revision", JOB, "--description", "Revised per comments", "--sheets", "B01");
    const front = await ok("front", "show", JOB);
    expect(front.issues.map((i: any) => [i.revision, i.description, i.sheets])).toEqual([
      // The camera takes its default typical, N1, so its detail Sheet O01 is in the set too.
      // Its schedules print by themselves (slice 12): Cable, parts list, Camera Schedule and the one-row Patching Schedule sharing G01.
      ["0", "Issued for Submittal", ["A01", "A02", "A03", "B01", "B02", "G01", "O01"]],
      ["1", "Revised per comments", ["B01"]],
    ]);
    expect(front.drawingList.rows.find((r: any) => r.sheet === "B01").issued).toEqual(["0", "1"]);
    expect(front.nextRevision).toBe("2");
  });

  it("says what is wrong and writes nothing", async () => {
    await ok("front", "add", JOB);
    await ok("front", "revision", JOB, "--description", "First", "--number", "A");
    const before = revision();
    expect((await fails("front", "revision", JOB, "--description", "Again", "--number", "A")).error).toMatch(/Revision A is already in the Drawing List/);
    expect((await fails("front", "set", JOB, "--status", "Final")).error).toBe('--status is one of Submitted, For Record, As Built, Budgetary, None, Custom, not "Final"');
    expect((await fails("front", "legend", JOB, "Nope", "show")).error).toMatch(/There is no Block "Nope". This job has: Verkada CD43, Verkada CD53/);
    expect(revision()).toBe(before);
  });
});
