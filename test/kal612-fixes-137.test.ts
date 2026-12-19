import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { parsePlot } from "../src/document/model.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";

/**
 * KAL-612 fixes 137 (blind test set 8 round 3: riser, intrusion and panel words).
 * - Job 03: the riser draws the expanders Plot adds, in the closet the schedules put them, with the bus on to the panel.
 * - Job 04: the modem ties to the panel, the phone board to the modem and storage to its recorder, not to the patch panel.
 * - Job 03: the DSC zone schedule names the motion sensor's and siren's part.
 * - Job 03: I33 is a floor-mount overhead door contact on a DSC zone (GRI 200-36).
 * - Job 03: the IXW-MA relay's parts list row is Intercom.
 * - Job 04: a MaxFit on a Lenel panel powers the boards too, so Plot buys no AL400ULPD8; the Hoffman words name no maker.
 * - Job 04: `typical list` shows the heading E1 prints with on a Lenel job.
 */

let root = "";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

type Cells = Record<string, string>;
async function rows(job: string, table: string): Promise<Cells[]> {
  const shown = (await ok("schedule", "show", job, table)) as { groups?: { rows: { cells: Cells }[] }[] };
  return (shown.groups ?? []).flatMap((group) => group.rows.map((row) => row.cells));
}
const riser = (job: string) => buildRiserModel(parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8")));

beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-f137-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

async function closetJob(job: string): Promise<void> {
  await ok("job", "new", job, "--name", job);
  await ok("closet", "add", job, "--floor", "1", "--name", "MDF");
  await ok("closet", "spot", job, "MDF", "--sheet", "B01", "--at", "8,8");
}
async function alarmJob(job: string): Promise<void> {
  await closetJob(job);
  await ok("device", "add", job, "--block", "BP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  await ok("job", "alarm", job, "dsc");
}
async function contacts(job: string, count: number, sheet = "B01"): Promise<void> {
  for (let n = 0; n < count; n += 1) await ok("device", "add", job, "--block", "DPC", "--sheet", sheet, "--at", `${2 + (n % 10)},${3 + Math.floor(n / 10)}`);
}

describe("added expanders on the riser (job 03 item 1)", { timeout: 240_000 }, () => {
  it("draws each added expander in its closet and runs the bus from the upstairs one on to the panel's closet", async () => {
    await alarmJob("R");
    const sheet = (await ok("sheet", "add", "R", "--section", "B", "--name", "Second Floor Plan", "--floor", "2")) as { sheet?: string; id?: string };
    const upstairs = sheet.sheet ?? sheet.id ?? "B02";
    await ok("closet", "add", "R", "--floor", "2", "--name", "IDF-2");
    await ok("closet", "spot", "R", "IDF-2", "--sheet", upstairs, "--at", "8,8");
    await contacts("R", 16);
    await contacts("R", 2, upstairs);
    const model = riser("R");
    const closet = (name: string) => model.closets.find((one) => one.closet.name === name)!;
    const lands = (name: string) => (closet(name).direct ?? []).flatMap((run) => run.lines);
    expect(lands("MDF")).toEqual(["BP-1-01", "BE-1-01"]);
    // IDF-2's zones land on BE-2-01 there, not on BP-1-01 down in the MDF.
    expect(lands("IDF-2")).toEqual(["BE-2-01"]);
    expect(closet("IDF-2").direct![0]!.code).toBe("(2) L3");
    const on = closet("IDF-2").onward ?? [];
    expect(on.map((one) => [one.closet.name, one.cables])).toEqual([["MDF", [{ cableTypeId: "cable-d3", count: 1 }]]]);
  });

  it("draws no added expander on a panel with zones to spare", async () => {
    await alarmJob("S");
    await contacts("S", 3);
    const closet = riser("S").closets[0]!;
    expect((closet.direct ?? []).flatMap((run) => run.lines)).toEqual(["BP-1-01"]);
    expect(closet.onward).toBeUndefined();
  });
});

describe("gear tied to the box it serves (job 04 item 2)", { timeout: 240_000 }, () => {
  it("ties the modem to the panel on A1, the phone board to the modem and storage to its recorder", async () => {
    await closetJob("G");
    await ok("device", "add", "G", "--block", "ACP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
    await ok("panel", "set", "G", "ACP-1-01", "--model", "LNL-X3300");
    await ok("device", "add", "G", "--block", "C", "--sheet", "B01", "--at", "3,3");
    // As job 04 did: his model on Plot's NVR-1, then a storage unit added for it.
    await ok("gear", "set", "G", "MDF", "NVR-1", "--model", "VXP-P2-96-6-D", "--maker", "Pelco", "--units", "2");
    await ok("gear", "add", "G", "MDF", "NVR");
    await ok("gear", "set", "G", "MDF", "NVR-2", "--model", "RAID6 storage, 18 TB", "--maker", "Pelco", "--description", "External storage unit for NVR-1");
    await ok("gear", "add", "G", "MDF", "MODEM");
    await ok("gear", "set", "G", "MDF", "GW-1", "--model", "5686G", "--maker", "US Robotics", "--description", "Serial Modem 56K, 2 POTS Lines");
    await ok("gear", "add", "G", "MDF", "TBB");
    const heads = riser("G").closets[0]!.headEnd;
    const byName = (name: string) => heads.find((head) => head.name === name)!;
    expect(byName("GW-1").link).toEqual({ to: byName("ACP-1-01").id, code: "A1" });
    expect(byName("TBB-1").link).toEqual({ to: byName("GW-1").id, words: "Phone Lines" });
    expect(byName("NVR-2").link).toEqual({ to: byName("NVR-1").id });
    expect(byName("NVR-1").link).toBeUndefined();
    // Each tied box sits just under the box it serves.
    const at = (name: string) => heads.findIndex((head) => head.name === name);
    expect(at("GW-1")).toBe(at("ACP-1-01") + 1);
    expect(at("TBB-1")).toBe(at("GW-1") + 1);
    expect(at("NVR-2")).toBe(at("NVR-1") + 1);
  });

  it("gives a phone board with no modem no cable at all", async () => {
    await closetJob("T");
    await ok("device", "add", "T", "--block", "C", "--sheet", "B01", "--at", "3,3");
    await ok("gear", "add", "T", "MDF", "NVR");
    await ok("gear", "add", "T", "MDF", "TBB");
    const heads = riser("T").closets[0]!.headEnd;
    const tbb = heads.find((head) => head.name === "TBB-1");
    if (tbb) expect(tbb).toMatchObject({ alone: true });
    expect(heads.find((head) => head.name === "NVR-1")?.link).toBeUndefined();
  });
});

describe("DSC zone schedule names the part (job 03 item 3)", { timeout: 240_000 }, () => {
  it("prints the motion sensor's and the siren's part after their words", async () => {
    await alarmJob("Z");
    await contacts("Z", 1);
    await ok("device", "add", "Z", "--block", "MS", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "Z", "--block", "SS", "--sheet", "B01", "--at", "6,6");
    const zones = await rows("Z", "intrusion");
    const type = (name: string) => zones.find((row) => row["Point Name"] === name)?.["Block Type"] ?? "";
    expect(type("MS-1-01")).toMatch(/^Motion Sensor \(\S+ [\w-]+\)$/);
    expect(type("SS-1-01")).toMatch(/^Siren \(\S+ [\w-]+\)$/);
    expect(type("DPC-1-01")).toMatch(/^Door Contact \(\S+ [\w-]+\)$/);
  });
});

describe("I33, the overhead door contact on a DSC zone (job 03 item 4)", { timeout: 240_000 }, () => {
  it("copies I33 from the library with no circuit or wiring findings", async () => {
    await ok("job", "new", "L", "--name", "L");
    const made = await ok("typical", "new", "L", "--from-library", "I33");
    const job = (await ok("check", "L", made.code ?? made.typical ?? "I33")) as { results?: { circuit: unknown[]; wiring: unknown[] }[] } & { circuit?: unknown[]; wiring?: unknown[] };
    for (const one of job.results ?? [job]) {
      expect(one.circuit ?? []).toEqual([]);
      expect(one.wiring ?? []).toEqual([]);
    }
  });

  it("lands an overhead door contact on a zone, names the GRI 200-36 and buys it", async () => {
    await alarmJob("O");
    await contacts("O", 1);
    await ok("device", "set", "O", "DPC-1-01", "--typical", "I33");
    const row = (await rows("O", "intrusion")).find((one) => one["Point Name"] === "DPC-1-01")!;
    expect(row["Block Type"]).toBe("Overhead Door Contact (GRI 200-36)");
    expect(row["Panel/Expander and Input"]).toMatch(/^BP-1-01 Z\d/);
    expect((await rows("O", "bom")).some((one) => one["Part Number"] === "200-36" || /200-36/.test(one["Part Number"] ?? ""))).toBe(true);
  });
});

describe("the IX relay adapter's System (job 03 item 5)", { timeout: 240_000 }, () => {
  it("files the IXW-MA under Intercom on the parts list", async () => {
    await closetJob("X");
    await ok("gear", "add", "X", "MDF", "IXW-MA");
    const row = (await rows("X", "bom")).find((one) => one["Part Number"] === "IXW-MA")!;
    expect(row.System).toBe("Intercom");
  });
});

async function lenelJob(job: string, supply?: string): Promise<void> {
  await closetJob(job);
  await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "8.5,8", "--location", "MDF");
  await ok("panel", "set", job, "ACP-1-01", "--model", "LNL-X3300");
  await ok("panel", "board", job, "ACP-1-01", "--add", "LNL-1200");
  await ok("panel", "set", job, "ACP-1-01", "--enclosure", "Hoffman A48H36DLP");
  for (const x of ["3", "4", "5"]) await ok("device", "add", job, "--block", "CR", "--sheet", "B01", "--at", `${x},3`);
  if (supply) await ok("panel", "supply", job, "ACP-1-01", "LPS1", "--model", supply);
}

describe("a MaxFit on a Lenel panel powers the boards too (job 04 item 6)", { timeout: 240_000 }, () => {
  it("buys no AL400ULPD8 board supply and keeps the MaxFit's load under 80%", async () => {
    await lenelJob("M", "MaxFit3F8AP");
    const shown = (await ok("panel", "show", "M", "ACP-1-01")) as { supplies: { tag: string; model: string; role: string }[]; budget: { supply: string; totalMa: number; capacityMa: number }[] };
    expect(shown.supplies.map((one) => one.model)).toEqual(["MaxFit3F8AP"]);
    const budget = shown.budget.find((one) => one.supply === "LPS1-1-01")!;
    expect(budget.totalMa / budget.capacityMa).toBeLessThan(0.8);
    const bom = await rows("M", "bom");
    expect(bom.some((one) => /AL400ULPD8/.test(one["Part Number"] ?? ""))).toBe(false);
    const hoffman = bom.find((one) => /A48H36/.test(one["Part Number"] ?? ""))!;
    expect(hoffman.Description).not.toMatch(/Mercury/);
    expect(JSON.stringify(await ok("job", "check", "M"))).not.toMatch(/LPS1-1-01[^"]*over/i);
  });

  it("keeps the AL400ULPD8 board supplies under a lock supply that powers locks only", async () => {
    await lenelJob("N");
    const shown = (await ok("panel", "show", "N", "ACP-1-01")) as { supplies: { model: string; role: string }[] };
    expect(shown.supplies.some((one) => one.role === "board")).toBe(true);
  });
});

describe("E1's heading as printed on a Lenel job (job 04 item 7)", { timeout: 240_000 }, () => {
  it("shows the Lenel board in the printed heading beside the stored one", async () => {
    await lenelJob("H");
    await ok("typical", "new", "H", "--from-library", "E1");
    await ok("device", "add", "H", "--block", "DPC", "--sheet", "B01", "--at", "6,6", "--panel", "ACP-1-01");
    await ok("device", "set", "H", "DPC-1-01", "--typical", "E1");
    const e1 = ((await ok("typical", "list", "H")) as { typical: string; heading: string; headingAsPrinted?: string }[]).find((one) => one.typical === "E1")!;
    expect(e1.headingAsPrinted ?? e1.heading).toMatch(/LNL-1100/);
    expect(e1.headingAsPrinted ?? e1.heading).not.toMatch(/MR16IN/);
  });
});
