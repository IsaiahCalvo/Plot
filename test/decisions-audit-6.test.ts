import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { backupFolderFor, patchingExcelHoldsEdits, readPlot, renamePlot } from "../src/document/plot-store.ts";
import { ipBlockForTag, parsePatchingXlsx, patchingTableOf, patchingXlsxPathFor } from "../src/document/patching.ts";
import { writeXlsxSheet } from "../src/document/xlsx.ts";
import { pagingChecks } from "../src/document/systems/paging-check.ts";
import { pagingZones } from "../src/document/systems/paging-zones.ts";
import type { SystemHost } from "../src/document/systems/host.ts";
import type { PlotDocument } from "../src/document/model.ts";

/**
 * Decisions audit 6 (docs/ui/build-v4/DECISIONS-AUDIT-6.md): the rulings of 2026-10-03 against the code since
 * audit 5. One test for each fix, then the rulings checked as built.
 */

const JOB = "Audit Six";
const FILE = "Audit Six/Audit Six.plt";
let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
async function fails(...argv: string[]): Promise<string> {
  const reply = await runCommand(root, argv);
  expect(reply.ok).toBe(false);
  return reply.ok ? "" : reply.error;
}
const doc = (): PlotDocument => readPlot(path.join(root, FILE)).document;
type Row = { devices: string[]; cells: Record<string, string> };
async function cableRows(): Promise<Row[]> {
  const shown = await ok("schedule", "show", JOB, "cable");
  const found: Row[] = [];
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") {
      const one = value as Partial<Row>;
      if (Array.isArray(one.devices) && one.cells) found.push(one as Row);
      else Object.values(value).forEach(walk);
    }
  };
  walk(shown);
  return found;
}

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-audit6-"));
  await ok("job", "new", JOB, "--name", JOB);
  await ok("sheet", "add", JOB, "--section", "B", "--name", "Second Floor", "--floor", "2");
  await ok("closet", "add", JOB, "--floor", "1", "--room", "108");
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("fix 1: a zone past an amplifier's channels is on no channel", () => {
  it("leaves the zone 3 speaker's run with no channel, and warns once", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "8,16", "--location", "MDF", "--zone", "1, 2, 3");
    for (const [x, zone] of [["6", "1"], ["9", "2"], ["12", "3"]]) await ok("device", "add", JOB, "--block", "SPK", "--sheet", "B01", "--at", `${x},11`, "--zone", zone!);
    const rows = await cableRows();
    const to = (tag: string) => rows.find((row) => row.cells.From === tag)?.cells.To;
    expect(to("SPK-1-01")).toBe("AMP-1-01, Ch 1");
    expect(to("SPK-1-02")).toBe("AMP-1-01, Ch 2");
    expect(to("SPK-1-03")).toBe("");
    const host = doc() as unknown as SystemHost;
    const zone3 = pagingZones(host).find((z) => z.number === "3")!;
    expect(zone3.amp).toBeUndefined();
    expect(zone3.pastChannels?.name).toBe("AMP-1-01");
    const texts = pagingChecks(host).map((f) => f.text);
    expect(texts).toContain("AMP-1-01 lists 3 zones, but its V18 has 2 channels, so Zone 3 gets no 70 V line. Feed it from another amplifier.");
    // The "type its zone number in an AMP's Zone field" advice was wrong here: it is typed.
    expect(texts.some((t) => t.startsWith("Feed Zone 3 from an amplifier"))).toBe(false);
  });

  it("lists three extra zones with an and", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "8,16", "--zone", "1, 2, 3, 4, 5");
    const texts = pagingChecks(doc() as unknown as SystemHost).map((f) => f.text);
    expect(texts).toContain("AMP-1-01 lists 5 zones, but its V18 has 2 channels, so Zone 3, Zone 4 and Zone 5 get no 70 V line. Feed them from another amplifier.");
  });

  it("says to quote a zone name that holds a comma (hub job 112 gap 5)", async () => {
    await ok("device", "add", JOB, "--block", "AMP", "--sheet", "B01", "--at", "8,16", "--zone", "Gym, A Wing Halls, Bathrooms and Media Center");
    const texts = pagingChecks(doc() as unknown as SystemHost).map((f) => f.text);
    expect(texts.find((t) => t.startsWith("AMP-1-01 lists 3 zones"))).toContain('put that name in quotes in the Zone field');
  });
});

describe("fix 2: a rename onto a name with a backups folder keeps Excel edits not yet applied", () => {
  it("carries the note of what Plot last wrote, so the save leaves his workbook", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3");
    const from = path.join(root, FILE);
    const document = doc();
    // He types an IP into the job's Excel and does not apply it.
    const table = patchingTableOf(document);
    const ipAt = table[0]!.findIndex((cell) => cell.toLowerCase() === "ip");
    const edited = table.map((cells, i) => (i === 1 ? cells.map((cell, j) => (j === ipAt ? "10.9.9.9" : cell)) : cells));
    writeFileSync(patchingXlsxPathFor(from), writeXlsxSheet({ sheetName: "Patching Schedule", rows: edited }));
    expect(patchingExcelHoldsEdits(from, document)).toBe(true);
    // An older job of the new name left its backups folder behind.
    const to = path.join(root, "Audit Six", "Renamed.plt");
    mkdirSync(backupFolderFor(to), { recursive: true });
    const saved = renamePlot({ document, from, to });
    expect(saved.patchingExcelKept).toBe(true);
    expect(existsSync(patchingXlsxPathFor(to))).toBe(true);
    const rows = await parsePatchingXlsx(new Uint8Array(readFileSync(patchingXlsxPathFor(to))));
    expect(rows.find((row) => row.tag === "C-1-01")?.ip).toBe("10.9.9.9");
  });
});

describe("rulings of 2026-10-03, checked as built", () => {
  it("numbers PIM runs across the floor and lands an M4 on the AC41's AUX cassette", async () => {
    await ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "6,15", "--location", "MDF", "--model", "AC41");
    for (const [x, door] of [["5", "101"], ["7", "102"]]) await ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", `${x},8`, "--door", door!, "--panel", "ACP-1-01", "--typical", "C2");
    await ok("block", "add", JOB, "--name", "GW", "--figure", "gateway", "--category", "Wireless Locks", "--typical", "M4");
    await ok("device", "add", JOB, "--block", "GW", "--sheet", "B01", "--at", "9,8", "--panel", "ACP-1-01");
    const rows = (await cableRows()).filter((row) => /^PIM-/.test(row.cells["Cable Tag"] ?? ""));
    expect(rows.map((row) => row.cells["Cable Tag"]).sort()).toEqual(["PIM-01-01", "PIM-01-02", "PIM-01-03"]);
    const gw = rows.find((row) => row.cells.From === "GW-1-01")!;
    expect(gw.cells.Terminations).toContain("AUX A (chained)");
  });

  it("brings an Excel row in on the job's camera Block, keeps the tag on Move to Sheet, and renumbers on the Sheet's floor", async () => {
    await ok("device", "add", JOB, "--block", "CD53", "--sheet", "B01", "--at", "6,3", "--at", "9,3", "--ip", "10.1.1.5");
    const job = doc();
    expect(ipBlockForTag(job.stencil, "C-1-09", job.devices)?.name).toBe("Verkada CD53");
    await ok("device", "move", JOB, "C-1-02", "--sheet", "B02");
    const moved = doc().devices.find((d) => d.name === "C-1-02")!;
    expect(moved.placement).toMatchObject({ sheetId: "B2" });
    expect(moved.patch.ip).toBe("10.1.1.5");
    await ok("device", "renumber", JOB, "C-1-02");
    expect(doc().devices.find((d) => d.id === moved.id)!.name).toBe("C-2-01");
  });

  it("names the Sheet by its number when the Device is already there", async () => {
    await ok("device", "add", JOB, "--block", "C", "--sheet", "B01", "--at", "6,3");
    expect(await fails("device", "move", JOB, "C-1-01", "--sheet", "B01")).toContain("C-1-01 is already on B01.");
  });
});
