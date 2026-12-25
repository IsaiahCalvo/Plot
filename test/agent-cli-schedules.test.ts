import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** `plot schedule ...`: the set schedules as Plot builds them, read as JSON, and put on Sheets. */

const { ok, fails, revision } = useJob(async (cli) => {
  await cli.ok("typical", "new", JOB, "--kind", "camera", "--from-library", "N1");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "5,5", "--typical", "N1", "--location", "Lobby");
  await cli.ok("device", "add", JOB, "--block", "C", "--sheet", "B02", "--at", "5,5", "--typical", "N1");
});

describe("plot schedule", () => {
  it("lists every schedule with its rows and sync line", async () => {
    const list = await ok("schedule", "list", JOB);
    // Slice 6: the tables of the Schedules pane (Cable Types, slice 15; Termination, slice 11 leftover; Wi-Fi, job 154); `camera` (the printed N Sheets) still shows and goes on Sheets.
    expect(list.map((s: any) => s.schedule)).toEqual(["camera-grid", "door", "patching", "access", "cable", "av", "bom", "lens", "zones", "amps", "stations", "clocks", "intrusion", "storage", "demo", "wifi", "rf", "enclosure", "board", "termination", "cableTypes"]);
    expect(list.find((s: any) => s.schedule === "cable")).toMatchObject({ title: "Cable Schedule", section: "G", rows: 2, sheets: ["G01"], sync: "Matches the plan." });
    expect((await ok("schedule", "show", JOB, "camera")).rows).toBe(2);
  });

  it("reads the cable schedule's rows by column header, with the Devices each row reads", async () => {
    const cable = await ok("schedule", "show", JOB, "cable");
    expect(cable.title).toBe("Cable Schedule");
    expect(cable.columns[0]).toBe("Cable Tag");
    const rows = cable.groups.flatMap((group: any) => group.rows);
    expect(rows.length).toBe(cable.rows);
    expect(rows.map((row: any) => row.devices[0])).toEqual(expect.arrayContaining(["C-1-01", "C-2-01"]));
    expect(rows[0].cells["Cable"]).toBe("A1");
    const grid = await ok("schedule", "show", JOB, "camera-grid");
    expect(grid.rows[0]).toMatchObject({ Tag: "C-1-01", Location: "Lobby" });
  });

  it("prints the camera schedule on N01 by itself; --off takes it off the set until it is put back, one undo step each", async () => {
    // Slice 12: a schedule the job needs is in the set once it has a row. A short one rides G01 with the short G schedules.
    expect((await ok("schedule", "show", JOB, "camera")).sheets).toEqual(["G01"]);
    await ok("schedule", "sheets", JOB, "camera", "--own-sheet");
    expect((await ok("schedule", "show", JOB, "camera")).sheets).toEqual(["N01"]);
    const off = await ok("schedule", "sheets", JOB, "camera", "--off");
    expect(off.changes.removed).toEqual(["Sheet N01"]);
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "9,5", "--typical", "N1");
    expect((await ok("schedule", "show", JOB, "camera")).sheets).toEqual([]);
    const step = await ok("schedule", "sheets", JOB, "Camera Schedule");
    expect(step.changes.added).toEqual(["Sheet N01"]);
    expect((await ok("schedule", "show", JOB, "camera")).rows).toBe(3);
    await ok("undo", JOB);
    expect((await ok("schedule", "show", JOB, "camera")).sheets).toEqual([]);
  });

  it("saves the columns a schedule prints, its order and sort, and lists them back", async () => {
    await ok("schedule", "columns", JOB, "camera", "--print", "Location,Camera Type", "--sort", "Location", "--desc");
    const view = await ok("schedule", "columns", JOB, "camera");
    expect(view.columns.filter((column: any) => column.prints).map((column: any) => column.column)).toEqual(["Block Name", "Location", "Camera Type"]);
    expect(view.sort).toEqual({ column: "Location", dir: "desc" });
    expect((await fails("schedule", "columns", JOB, "camera", "--print", "Color")).error).toContain('The Camera Schedule has no column "Color".');
    // Patching takes print columns too (slice 12 leftover); Tag always prints.
    await ok("schedule", "columns", JOB, "patching", "--print", "IP", "--order", "IP");
    const patching = await ok("schedule", "columns", JOB, "patching");
    expect(patching.columns.filter((column: any) => column.prints).map((column: any) => column.column)).toEqual(["IP", "Tag"]);
    await ok("schedule", "columns", JOB, "patching", "--reset");
    await ok("schedule", "columns", JOB, "camera", "--reset");
    expect((await ok("schedule", "columns", JOB, "camera")).columns.every((column: any) => column.prints)).toBe(true);
  });

  it("says which schedules exist when a name is wrong, and writes nothing", async () => {
    const before = revision();
    expect((await fails("schedule", "show", JOB, "fire")).error).toBe('There is no schedule "fire". Plot has: camera-grid, door, patching, access, cable, av, bom, lens, zones, amps, stations, clocks, intrusion, storage, demo, wifi, rf, enclosure, board, termination, cableTypes, camera.');
    expect((await fails("schedule", "sheets", JOB, "door", "--sheet", "B01")).error).toContain("Leave out --sheet");
    expect((await fails("schedule", "sheets", JOB, "enclosure")).error).toContain("Plot always prints the Enclosure Schedule on G01");
    expect(revision()).toBe(before);
  });
});
