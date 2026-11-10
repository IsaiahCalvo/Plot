import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand, type CommandReply } from "../src/agent/commands.ts";
import { actionCatalog } from "../src/agent/actions-catalog.ts";
import { readPlot } from "../src/document/plot-store.ts";

/**
 * The `plot` command layer (docs/agents/plot-for-agents.md): every write is a
 * desk action, one undo step, saved with the file's revision; reads are
 * named the way the drawing names things; mistakes come back in words.
 */

let root = "";
const JOB = "Maple School";
const FILE = "Maple School/Maple Street School.plt";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

async function fails(...argv: string[]): Promise<Extract<CommandReply, { ok: false }>> {
  const reply = await runCommand(root, argv);
  expect(reply.ok).toBe(false);
  return reply as Extract<CommandReply, { ok: false }>;
}

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-agent-"));
  // A new job is the desk's New Project: A01 to A03 and the floor plan B01.
  await ok("job", "new", JOB, "--name", "Maple Street School");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("plot command layer: job, sheets and devices", () => {
  it("adds a Device with its facts as one named step, and reads it back by tag", async () => {
    const step = await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,8", "--location", "Lobby", "--ip", "10.0.0.5");
    expect(step.label).toBe("Place Device C-1-01, then 2 more edits");
    // The camera's Block brings its default Typical N2 in, and its detail Sheet; its schedules print by themselves (slice 12).
    // The Cable Schedule, the parts list and the Camera Schedule are short, so they share G01.
    // The one-row Patching Schedule rides G01 too, so there is no D01.
    expect(step.changes.added).toEqual(["Device C-1-01", "Sheet G01", "Sheet O01", "Typical N2"]);
    const list = await ok("device", "list", JOB);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ device: "C-1-01", sheet: "B01", at: [10, 8], fields: { location: "Lobby" }, patch: { ip: "10.0.0.5" } });
  });

  it("moves, undoes and redoes through the journal beside the PLT", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,8");
    await ok("device", "move", JOB, "C-1-01", "--to", "12,9");
    expect((await ok("device", "list", JOB))[0].at).toEqual([12, 9]);
    const undone = await ok("undo", JOB);
    expect(undone.label).toMatch(/^Undo /);
    expect((await ok("device", "list", JOB))[0].at).toEqual([10, 8]);
    await ok("redo", JOB);
    expect((await ok("device", "list", JOB))[0].at).toEqual([12, 9]);
    expect((await ok("history", JOB)).undo.length).toBe(2);
  });

  it("refuses to undo over a save made elsewhere (the desk)", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,8");
    const file = path.join(root, FILE);
    const { document } = readPlot(file);
    writeFileSync(file, JSON.stringify({ ...document, symbolSizeIn: 0.3 }));
    const reply = await fails("undo", JOB);
    expect(reply.error).toMatch(/changed outside this command line/);
  });

  it("says what is there when a name is wrong, and writes nothing", async () => {
    const before = readPlot(path.join(root, FILE)).revision;
    const reply = await fails("device", "add", JOB, "--block", "Nope", "--sheet", "B01", "--at", "1,1");
    expect(reply.error).toMatch(/There is no Block "Nope". This job has: Verkada CD43, Verkada CD53/);
    expect((await fails("sheet", "title", JOB, "B09", "--field", "site", "--value", "x")).error).toMatch(/There is no Sheet "B09". This job has: A01, A02, A03, B01/);
    expect(readPlot(path.join(root, FILE)).revision).toBe(before);
  });

  it("applies any desk action by JSON, and rejects an unknown one", async () => {
    const step = await ok("act", JOB, "--action", JSON.stringify({ type: "createSheet", section: "B", name: "Second Floor", buildingFloor: 2 }));
    expect(step.label).toBe("Add Sheet B02");
    expect((await fails("act", JOB, "--action", '{"type":"teleport"}')).error).toMatch(/no action "teleport"/);
  });

  it("dry-run reports the change and keeps the file", async () => {
    const before = readPlot(path.join(root, FILE)).revision;
    const step = await ok("sheet", "add", JOB, "--section", "B", "--dry-run");
    expect(step).toMatchObject({ dryRun: true, changes: { added: ["Sheet B02"] } });
    expect(readPlot(path.join(root, FILE)).revision).toBe(before);
  });

  it("renames the project and its file together; command-line undo starts again", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "10,8");
    const renamed = await ok("job", "rename", JOB, "--name", "Maple Annex");
    expect(renamed.job).toBe("Maple School/Maple Annex.plt");
    expect((await ok("job", "show", JOB)).project).toBe("Maple Annex");
    expect((await fails("undo", JOB)).error).toBe("There is nothing to undo from the command line");
  });

  it("asks which PLT when a job folder holds two", async () => {
    await ok("job", "new", JOB, "--name", "Second Copy");
    expect((await fails("job", "show", JOB)).error).toBe("Maple School holds 2 PLTs. Name one: Maple School/Maple Street School.plt, Maple School/Second Copy.plt");
  });

  it("edits a job headless, with no app open: one Sheet takes its own site (Isaiah, 2026-10-02)", async () => {
    await ok("sheet", "add", JOB, "--section", "B", "--name", "Second Floor", "--floor", "2");
    await ok("sheet", "title", JOB, "B01", "--field", "site", "--value", "Maple Street School");
    await ok("sheet", "own-site", JOB, "B02");
    await ok("sheet", "title", JOB, "B02", "--field", "site", "--value", "Oak Street School");
    // job new also makes the front Sheets A01 to A03; this test is about the plans.
    const sheets = readPlot(path.join(root, FILE)).document.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.id.startsWith("B"));
    expect(sheets.map((sheet) => [sheet.id, sheet.titleBlock.site, sheet.ownSite ?? false])).toEqual([
      ["B1", "Maple Street School", false],
      ["B2", "Oak Street School", true],
    ]);
    expect(actionCatalog().map((entry) => entry.type)).toContain("setSheetOwnSite");
  });

  it("lists every action type the desk applies, including the new whole-wiring edit", () => {
    const types = actionCatalog().map((entry) => entry.type);
    expect(types.length).toBeGreaterThan(120);
    for (const type of ["dropDevice", "moveDevices", "editTypicalWiring", "setTypicalWiring", "placeUnderlay", "deleteSheet", "renumberDevices"]) expect(types).toContain(type);
  });
});
