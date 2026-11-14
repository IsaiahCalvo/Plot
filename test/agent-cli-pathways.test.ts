import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/** `plot pathway ...`, `plot device tag` and `plot matchline ...`: the plan edits the floor-plan work added. */

const { ok, fails, revision, root } = useJob(async (cli) => {
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "8,5");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "12,9");
});

describe("plot pathway", () => {
  it("lets a home run go on along a route on another Sheet (St John's gap 6)", async () => {
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Church", "--floor", "1");
    for (const sheet of ["B01", "B02"]) await ok("sheet", "scale", JOB, sheet, "--scale", `1" = 20'-0"`);
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", "2,2 12,2", "--to", "MDF");
    const trunk = (await ok("pathway", "list", JOB, "--sheet", "B01"))[0];
    const step = await ok("pathway", "add", JOB, "--sheet", "B02", "--kind", "homeRun", "--points", "2,2 6,2", "--continues", "B01/1");
    expect(step.continues).toMatch(/^Goes on [\d.]+ ft along B01\/1/);
    const run = (await ok("pathway", "list", JOB, "--sheet", "B02"))[0];
    expect(run.to).toBe("MDF (cont. on B01)");
    expect(Number(run.label.match(/(\d+(?:\.\d+)?) ft more off the Sheet/)![1])).toBeCloseTo(trunk.lengthFt, 0);
    expect((await fails("pathway", "edit", JOB, "B02/1", "--continues", "B01/1", "--beyond", "20")).error).toMatch(/not both/);
    await ok("undo", JOB);
    await ok("undo", JOB);
    await ok("undo", JOB);
    await ok("undo", JOB);
    await ok("undo", JOB);
  });

  it("draws a conduit through two cameras, reads it back as B01/1, and undoes it", async () => {
    const step = await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "conduit", "--points", "5,5 8,5 8,2", "--size", '1"');
    expect(step.label).toBe("Draw pathway");
    expect(step.changes.changed).toEqual(["Sheet B01"]);
    const list = await ok("pathway", "list", JOB);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ pathway: "B01/1", sheet: "B01", kind: "conduit", label: 'Conduit 1"', points: [[5, 5], [8, 5], [8, 2]], devices: ["C-1-01", "C-1-02"] });
    await ok("undo", JOB);
    expect(await ok("pathway", "list", JOB)).toEqual([]);
  });

  it("changes a pathway's kind, closet end and Devices, then deletes it", async () => {
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "conduit", "--points", "5,5;8,5");
    await ok("pathway", "edit", JOB, "B01/1", "--kind", "homeRun", "--to", "IDF-2", "--devices", "C-1-01,C-1-03");
    expect((await ok("pathway", "list", JOB, "--sheet", "B01"))[0]).toMatchObject({ kind: "homeRun", label: "Home run to IDF-2", to: "IDF-2", devices: ["C-1-01", "C-1-03"] });
    const gone = await ok("pathway", "delete", JOB, "B01/1");
    expect(gone.changes.changed).toEqual(["Sheet B01"]);
    expect(await ok("pathway", "list", JOB)).toEqual([]);
  });

  it("a short leg joins a trunk and rides it to the closet, serving only the Devices named (hub, Roosevelt B04)", async () => {
    // The trunk passes C-1-01 and C-1-02 and ends at the closet, 14,2.
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "homeRun", "--points", "5,5 8,5 8,2 14,2", "--to", "MDF", "--devices", "C-1-01", "--only");
    expect((await ok("pathway", "list", JOB))[0]).toMatchObject({ devices: ["C-1-01"], to: "MDF" });
    // C-1-03 at 12,9: one point, and the leg drops straight onto the trunk's last leg and runs to its end.
    await ok("pathway", "add", JOB, "--sheet", "B01", "--points", "12,9", "--joins", "B01/1", "--devices", "C-1-03");
    const leg = (await ok("pathway", "list", JOB))[1];
    expect(leg).toMatchObject({ pathway: "B01/2", kind: "homeRun", to: "MDF", points: [[12, 9], [12, 2], [14, 2]], devices: ["C-1-03"] });
    // A leg that meets the trunk early rides the rest of it.
    await ok("pathway", "add", JOB, "--sheet", "B01", "--points", "6,7", "--joins", "B01/1", "--devices", "C-1-02");
    expect((await ok("pathway", "list", JOB))[2]).toMatchObject({ points: [[6, 7], [6, 5], [8, 5], [8, 2], [14, 2]], devices: ["C-1-02"] });
    expect((await fails("pathway", "add", JOB, "--sheet", "B01", "--points", "6,7", "--joins", "B02/1")).error).toMatch(/B02/);
  });

  it("pins a tag bubble and puts it back", async () => {
    const tagAt = () => readPlot(path.join(root(), FILE)).document.devices.find((d) => d.name === "C-1-01")?.tagAt;
    const step = await ok("device", "tag", JOB, "C-1-01", "--at", "0.5,-0.4");
    expect(step.changes.changed).toEqual(["Device C-1-01"]);
    // A typed offset is kept as typed (exact): it is drawn there once the bubble clears its symbol.
    expect(tagAt()).toEqual({ dxIn: 0.5, dyIn: -0.4, exact: true });
    // The reply says where the bubble prints on the set's paper.
    expect(step.tags).toHaveLength(1);
    expect(step.tags[0]).toMatchObject({ device: "C-1-01", paper: expect.stringMatching(/11x17|Arch D/), leader: expect.any(Boolean) });
    expect(step.tags[0].centersIn).toBeGreaterThan(0);
    const far = await ok("device", "tag", JOB, "C-1-01", "--at", "2,0");
    expect(far.tags[0]).toMatchObject({ prints: [2, 0], leader: true });
    expect(far.tags[0].note).toBeUndefined();
    expect(far.tags[0].clearIn).toBeGreaterThan(0.3);
    await ok("device", "tag", JOB, "C-1-01", "--back");
    expect(tagAt()).toBeUndefined();
    expect((await fails("device", "tag", JOB, "C-1-01", "--at", "40,0")).error).toMatch(/within 6 in/);
  });

  it("draws a match line to B02 and points it elsewhere", async () => {
    await ok("matchline", "add", JOB, "--sheet", "B01", "--from", "15,1", "--to", "15,10", "--target", "B02");
    expect(await ok("matchline", "list", JOB)).toEqual([expect.objectContaining({ matchline: "B01/1", sheet: "B01", from: [15, 1], to: [15, 10], target: "B02" })]);
    await ok("matchline", "target", JOB, "B01/1", "--target", "none");
    expect((await ok("matchline", "list", JOB))[0].target).toBeNull();
  });

  it("says what exists when a pathway or kind is wrong, and writes nothing", async () => {
    await ok("pathway", "add", JOB, "--sheet", "B01", "--kind", "tray", "--points", "1,1 9,1");
    const before = revision();
    expect((await fails("pathway", "edit", JOB, "B01/4", "--size", '6"')).error).toBe('There is no pathway "B01/4". This job has: B01/1.');
    expect((await fails("pathway", "add", JOB, "--sheet", "B01", "--kind", "pipe", "--points", "1,1 2,2")).error).toBe('--kind is one of homeRun, conduit, jHooks, tray, not "pipe"');
    expect((await fails("pathway", "add", JOB, "--sheet", "B01", "--kind", "conduit", "--points", "1,1")).error).toMatch(/A pathway needs two points apart/);
    expect((await fails("matchline", "target", JOB, "B01/1", "--target", "B02")).error).toBe('There is no match line "B01/1". This job has: none yet.');
    expect(revision()).toBe(before);
  });
});
