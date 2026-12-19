import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { checkCircuit } from "../src/document/circuit/index.ts";
import { parsePlot } from "../src/document/model.ts";
import { panelJob } from "../src/document/panel-layout/index.ts";
import { turnstileBankRows } from "../src/document/set-schedules/bom-turnstile.ts";
import { BUILTIN_A50, BUILTIN_D4 } from "../src/document/typicals-builtin-plain.ts";

/**
 * Blind test set 6 round 4 (KAL-612), fixes 104.
 * - The AMAG elevator controller gets its own enclosure, tag and Enclosure Schedule row, in its closet or the room he names (job 04).
 * - Hand-added AMAG OC4/8 boards beside an elevator controller get a "bought twice" finding with the clear command (job 04).
 * - A turnstile bank lists its master and end pedestals, power supplies, desk controller and cables (job 04).
 * - Library A50 (strike door with an Aiphone IX-DA) and D4 (reader opens an existing gate operator) pass the circuit checker.
 * - The owner's rack nobody picked prints as one plain "Rack (by others)" line (job 02).
 * - `closet wall --patch-panels others` marks a closet's patch panels the owner's, and job check points to it (job 04).
 */

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const fails = async (...argv: string[]): Promise<string> => {
  const reply = await runCommand(root, argv);
  expect(reply.ok).toBe(false);
  return reply.ok ? "" : String(reply.error);
};
const docOf = (job: string) => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
const spots = (n: number, x0 = 3, y0 = 4): string[] => Array.from({ length: n }, (_, i) => `${x0 + (i % 10) * 0.8},${y0 + Math.floor(i / 10) * 0.8}`);
const at = (list: readonly string[]) => list.flatMap((spot) => ["--at", spot]);
type Rows = { rows: { cells: Record<string, string> }[] };
async function rowsOf(job: string, schedule: string): Promise<Record<string, string>[]> {
  const shown = (await ok("schedule", "show", job, schedule)) as Rows & { groups?: Rows[] };
  return (shown.groups ?? [shown]).flatMap((g) => g.rows.map((r) => r.cells));
}

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f104-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("the AMAG elevator controller has a home", { timeout: 300_000 }, () => {
  const JOB = "Elev";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Storage");
    await ok("closet", "add", JOB, "--floor", "1", "--name", "IDF", "--room", "Office");
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,6.6", "--location", "Storage");
    await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", ...at(spots(2)), "--typical", "G1");
    await ok("panel", "set", JOB, "ACP-1-01", "--model", "AMAG");
  }, 300_000);

  it("tags it, puts it in the panel's closet, and gives it an Enclosure Schedule row and a BOM Where", async () => {
    const shown = await ok("panel", "show", JOB, "ACP-1-01");
    expect(shown.elevatorControllers).toEqual([expect.stringMatching(/^ACP-ELEV-1-01: AMAG M2150-ELEV.* in MDF/)]);
    expect(shown.elevatorRoom).toMatch(/--elevator-room/);
    const row = (await rowsOf(JOB, "enclosure")).find((r) => JSON.stringify(r).includes("ACP-ELEV-1-01"));
    expect(JSON.stringify(row)).toContain("Elevator Controller Enclosure");
    const bom = (await rowsOf(JOB, "bom")).find((r) => r["Part Number"] === "M2150-ELEV");
    expect(JSON.stringify(bom)).toContain("ACP-ELEV-1-01 in MDF");
  });

  it("moves it to a room he names, or to another closet, and a blank resets it", async () => {
    await ok("panel", "set", JOB, "ACP-1-01", "--elevator-room", "Elevator Machine Room");
    let row = (await rowsOf(JOB, "enclosure")).find((r) => JSON.stringify(r).includes("ACP-ELEV-1-01"));
    expect(JSON.stringify(row)).toMatch(/elevator machine room, on ACP-1-01/i);
    expect((await ok("panel", "show", JOB, "ACP-1-01")).elevatorControllers[0]).toMatch(/in Elevator Machine Room$/);
    await ok("panel", "set", JOB, "ACP-1-01", "--elevator-room", "IDF");
    expect((await ok("panel", "show", JOB, "ACP-1-01")).elevatorControllers[0]).toMatch(/in IDF/);
    row = (await rowsOf(JOB, "enclosure")).find((r) => JSON.stringify(r).includes("ACP-ELEV-1-01"));
    expect(JSON.stringify(row)).toContain("Elevator Controller Enclosure");
    await ok("panel", "set", JOB, "ACP-1-01", "--elevator-room", "");
    expect((await ok("panel", "show", JOB, "ACP-1-01")).elevatorControllers[0]).toMatch(/in MDF/);
  });

  it("refuses --elevator-room on a panel with no elevator controller", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "18,8", "--location", "Storage");
    await ok("panel", "set", JOB, "ACP-1-02", "--model", "AMAG", "--controller", "none");
    expect(await fails("panel", "set", JOB, "ACP-1-02", "--elevator-room", "EMR")).toMatch(/elevator controller/i);
  });

  it("says floor relays are bought twice when he added OC4/8 boards, with the command to clear them", async () => {
    await ok("panel", "board", JOB, "ACP-1-01", "--add", "M2150-OC4/8");
    const findings = panelJob(docOf(JOB)).findings.map((f) => f.text).join("\n");
    expect(findings).toMatch(/Floor relays bought twice: you added .*M2150-OC4\/8.* to ACP-1-01.*M2150-ELEV/);
    expect(findings).toMatch(/plot override clear <job> panel\/board\/.+\/added/);
    const list = await ok("panel", "list", JOB);
    expect(list.findings.join("\n")).toMatch(/plot override clear "Elev" panel\/board\//);
  });
});

describe("a turnstile bank on the Bill of Materials", { timeout: 300_000 }, () => {
  it("counts n + 1 pedestals a bank, one supply for two masters, and a cable pair to each master", () => {
    const rows = turnstileBankRows([5]);
    const qty = (word: RegExp) => rows.find((r) => word.test(r.description))?.qty;
    expect(qty(/Pedestal, Master/)).toBe(5);
    expect(qty(/Pedestal, End/)).toBe(1);
    expect(qty(/Power Supply/)).toBe(3);
    expect(qty(/Push Button Controller/)).toBe(1);
    expect(qty(/Control Cable/)).toBe(5);
    expect(qty(/Power Cable/)).toBe(5);
    expect(turnstileBankRows([2, 3]).find((r) => /Power Supply/.test(r.description))?.qty).toBe(3);
  });

  it("replaces T1's one-pedestal-a-lane row in a job", async () => {
    const JOB = "Lanes";
    await ok("job", "new", JOB, "--name", JOB);
    await ok("block", "add", JOB, "--name", "Turnstile", "--figure", "cardReader", "--category", "Doors", "--prefix", "TS", "--typical", "T1");
    await ok("device", "add", JOB, "--block", "Turnstile", "--sheet", "B01", ...at(spots(3)));
    const rows = await rowsOf(JOB, "bom");
    const text = JSON.stringify(rows);
    expect(text).not.toMatch(/Turnstile Pedestals and Lane Controller/);
    const qty = (word: RegExp) => rows.find((r) => word.test(r.Description ?? ""))?.Qty;
    expect(qty(/Turnstile Pedestal, Master/)).toBe("3");
    expect(qty(/Turnstile Pedestal, End/)).toBe("1");
    expect(qty(/Turnstile Power Supply/)).toBe("2");
    expect(qty(/Turnstile Control Cable/)).toBe("3");
  });
});

describe("the owner's network gear nobody picked", { timeout: 300_000 }, () => {
  const JOB = "Owner";
  beforeAll(async () => {
    await ok("job", "new", JOB, "--name", JOB);
    await ok("closet", "add", JOB, "--floor", "1", "--name", "MDF", "--room", "Office 1");
    await ok("device", "add", JOB, "--block", "Verkada CD43", "--sheet", "B01", ...at(spots(6)));
  }, 300_000);

  it("prints the rack as one plain Rack (by others) line, with no make", async () => {
    const racks = (await rowsOf(JOB, "bom")).filter((r) => /^Rack\b/.test(r.Description ?? "") || /rack/i.test(r["Part Number"] ?? ""));
    expect(racks.map((r) => r.Description)).toEqual(["Rack (by others)"]);
    expect(racks[0]!["Part Number"] ?? "").toBe("");
  });

  it("job check points to closet wall --patch-panels others, which takes the patch panels off the BOM", async () => {
    const before = await ok("job", "check", JOB);
    expect(before.checks.ownersPatchPanels?.hint).toMatch(/plot closet wall Owner "MDF \(Office 1\)" --patch-panels others\./);
    await ok("closet", "wall", JOB, "MDF (Office 1)", "--patch-panels", "others");
    const closet = (await ok("closet", "list", JOB)).closets[0];
    expect(closet.contents).toContain("PP (By Others)");
    expect(JSON.stringify(await rowsOf(JOB, "bom"))).not.toMatch(/Patch Panel/i);
    expect((await ok("job", "check", JOB)).checks.ownersPatchPanels).toBeUndefined();
    expect(await fails("closet", "wall", JOB, "all", "--patch-panels", "others")).toMatch(/Nothing changed/);
    await ok("closet", "wall", JOB, "MDF", "--patch-panels", "edc");
    expect((await ok("closet", "list", JOB)).closets[0].contents).toContain("PP (C6)");
  });
});

describe("library Typicals from the 550 Madison details", () => {
  it("A50: a strike door with an Aiphone IX-DA station passes the circuit checker", () => {
    expect(JSON.stringify(BUILTIN_A50.parts).includes("IX-DA")).toBe(true);
    expect(checkCircuit(BUILTIN_A50.wiring as never).problems.filter((p: any) => !p.excepted)).toEqual([]);
  });

  it("D4: a long range reader opens an existing gate operator, and passes the circuit checker", () => {
    expect(JSON.stringify(BUILTIN_D4.parts).includes("Long Range Card Reader")).toBe(true);
    expect(checkCircuit(BUILTIN_D4.wiring as never).problems.filter((p: any) => !p.excepted && p.severity !== "advice")).toEqual([]);
  });
});
