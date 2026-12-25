import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { keptValue } from "../src/document/door-kept.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { printedScalesIn } from "../src/document/printed-scale.ts";
import { BUILTIN_A59 } from "../src/document/typicals-builtin-f142.ts";
import { BUILTIN_F163 } from "../src/document/typicals-builtin-f163.ts";

/**
 * KAL-612 fixes 166 (blind test set 10 round 2: doors and access). Job 01 is the fire station, job 02 the three-school
 * access retrofit (RSA Engineering), job 03 the intercom and access school.
 */

let root = "";
const run = async (...argv: string[]): Promise<any> => {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
};
type Rows = { rows: { cells: Record<string, string> }[] };
const cells = async (job: string, table: string) => {
  const shown = (await run("schedule", "show", job, table)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
};

beforeAll(() => {
  setNightlyForRun(true);
  root = mkdtempSync(path.join(tmpdir(), "plot-f166-"));
});
afterAll(() => {
  setNightlyForRun(null);
  rmSync(root, { recursive: true, force: true });
});

describe("A61, A62 and D6 on a Mercury panel (item 1, jobs 02 and 03 bug 1)", () => {
  it("lands the sequencer run on the board's NO and C, so the panel check finds no wrong landing", async () => {
    await run("job", "new", "SQ", "--name", "SQ");
    await run("device", "add", "SQ", "--block", "ACP", "--sheet", "B01", "--at", "2,2");
    for (const [typical, x] of [["A61", 4], ["A62", 6], ["D6", 8]] as const) {
      await run("device", "add", "SQ", "--block", "CR", "--sheet", "B01", "--at", `${x},5`, "--typical", typical);
    }
    const listed = await run("panel", "list", "SQ");
    expect(listed.panels[0].boards[0]).toBe("LP1502");
    expect(listed.findings).toEqual([]);
    for (const t of BUILTIN_F163.slice(0, 3)) {
      const sq = t.wiring!.cables.find((cable) => cable.id === "SQ")!;
      expect(sq.homeTerminals).toEqual({ Red: "NO", Black: "C" });
    }
  }, 240_000);
});

describe("a kept door operator (item 2, job 02 gap 2)", () => {
  it("reads operator as a kept part", () => {
    expect(keptValue("operator")).toBe("Operator");
    expect(keptValue("lock, ADO")).toBe("Lock, Operator");
  });

  it("buys the operators of new doors only when the contractor furnishes them; kept ones stay, their buttons bought", async () => {
    await run("job", "new", "OK", "--name", "OK");
    for (const x of [2, 4, 6]) await run("device", "add", "OK", "--block", "CR", "--sheet", "B01", "--at", `${x},3`, "--typical", "A62");
    await run("job", "operators", "OK", "contractor");
    await run("device", "status", "OK", "CR-1-02", "CR-1-03", "new", "--keep", "operator");
    const bom = await cells("OK", "bom");
    expect(bom.find((row) => row["Part Number"] === "4642")?.Qty).toBe("1");
    expect(bom.find((row) => row["Part Number"] === "CM-45/4")?.Qty).toBe("6");
  }, 240_000);
});

describe("A59's key switch and held open note (item 3, job 02 gap 8)", () => {
  it("buys the Securitron KP1A as A61 and A62 do, never TBD", () => {
    const row = BUILTIN_A59.parts.find((part) => /Key Switch/i.test(part.description))!;
    expect([row.maker, row.partNumber]).toEqual(["Securitron", "KP1A"]);
    expect(BUILTIN_A59.wiring!.parts.find((part) => part.id === "KS")!.productId).toBe("Securitron KP1A");
  });

  it("notes the held open alarm through the reader on A59, with no operator words", () => {
    const note = BUILTIN_A59.notes.find((text) => text.startsWith("Held Open Alarm"));
    expect(note).toMatch(/card reader's beeper/);
    expect(note).not.toMatch(/operator/i);
  });
});

describe("A63's notes (item 4, job 01 bug 3)", () => {
  it("names no operator: the pair has none", () => {
    const a63 = BUILTIN_F163[3]!;
    expect(a63.wiring!.parts.some((part) => part.kind === "doorOperator")).toBe(false);
    expect(a63.notes.join(" ")).toMatch(/Held Open Alarm/);
    expect(a63.notes.join(" ")).not.toMatch(/operator/i);
  });
});

describe("panel findings when two buildings share a tag (item 5, job 02 bug 2)", () => {
  it("lists each finding on its own building's panel, and job check names the building", async () => {
    await run("job", "new", "TB", "--name", "TB");
    await run("sheet", "add", "TB", "--section", "B", "--floor", "1");
    for (const [sheet, building] of [["B01", "Begich"], ["B02", "West"]] as const) {
      await run("sheet", "building", "TB", sheet, "--building", building);
      await run("sheet", "own-site", "TB", sheet);
      await run("device", "add", "TB", "--block", "ACP", "--sheet", sheet, "--at", "2,2");
    }
    await run("device", "add", "TB", "--block", "CR", "--sheet", "B01", "--at", "5,5", "--typical", "A59");
    await run("device", "add", "TB", "--block", "CR", "--sheet", "B02", "--at", "5,5", "--typical", "A1");
    await run("panel", "set", "TB", "West/ACP-1-01", "--model", "AC42");
    expect((await run("panel", "show", "TB", "Begich/ACP-1-01")).findings).toEqual([]);
    expect((await run("panel", "show", "TB", "West/ACP-1-01")).findings).toEqual([expect.stringMatching(/^Two systems/)]);
    const checked = JSON.stringify(await run("job", "check", "TB"));
    expect(checked).toContain("West/ACP-1-01: Two systems");
  }, 240_000);
});

describe("labor (item 6, job 02 bugs 3 and 4)", () => {
  it("drops the sequencers from No rate once a labor line names them", async () => {
    await run("job", "new", "LB", "--name", "LB");
    await run("device", "add", "LB", "--block", "ACP", "--sheet", "B01", "--at", "2,2");
    await run("device", "add", "LB", "--block", "CR", "--sheet", "B01", "--at", "4,3", "--typical", "A62");
    const before = await run("labor", "show", "LB");
    expect(before.noRate.map((item: { item: string }) => item.item)).toContain("Vestibule sequencer");
    await run("labor", "line", "LB", "--task", "Install and program the ADO sequencer", "--hours", "1.5", "--qty", "1", "--per", "sequencer", "--system", "Access Control");
    const after = await run("labor", "show", "LB");
    expect(after.noRate.map((item: { item: string }) => item.item)).not.toContain("Vestibule sequencer");
    // A62's door station runs on A1, CAT 6: the line says so (EDC's cell reads "Cat6A field runs for intercom").
    const tasks = after.lines.map((line: { task: string }) => line.task);
    expect(tasks).toContain("CAT 6 run to an intercom or master station");
    expect(tasks).not.toContain("CAT 6A run to an intercom or master station");
  }, 240_000);
});

describe("plan text's scale (item 7, job 02 page 4)", () => {
  it("reads a view number before 1/32\" = 1'-0\" as the view number, not 1 1/32\"", () => {
    expect(printedScalesIn('ROMIG MIDDLE SCHOOL REFERENCE PLAN 1 1/32" = 1\'-0"')[0]).toBeCloseTo(1 / 32 / 12, 9);
    // A real 1 1/2" detail scale keeps its whole part.
    expect(printedScalesIn('DETAIL 1 1/2" = 1\'-0"')[0]).toBeCloseTo(1.5 / 12, 9);
  });
});
